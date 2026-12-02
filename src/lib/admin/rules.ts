import { z } from "zod";
export const deviceStatuses = ["disponible", "activo", "mantenimiento", "desactivado"] as const;
export const deviceTypes = ["NFC", "QR", "NFC + QR"] as const;
export const destinationTypes = [
  "Google Reviews",
  "WhatsApp",
  "menú",
  "reservaciones",
  "sitio web",
  "otro",
] as const;
export const productionLinkBase = "https://go.nomaa.app";
// Links never depend on the domain used to open the panel.
export function checkLinkBase(raw: string | undefined): {
  base: string;
  ok: boolean;
  reason?: string;
} {
  const base = (raw?.trim() || productionLinkBase).replace(/\/+$/, "");
  if (base !== productionLinkBase)
    return {
      base,
      ok: false,
      reason: `La dirección base configurada (${base}) no es ${productionLinkBase}.`,
    };
  return { base, ok: true };
}
export const linkBaseStatus = checkLinkBase(
  import.meta.env["VITE_PUBLIC_LINK_BASE"] as string | undefined,
);
export function linkBase(): string {
  return linkBaseStatus.base;
}
/** Legacy random-code link, retained for plates already manufactured. */
export function permanentUrl(publicCode: string, base: string = linkBase()) {
  return `${base.replace(/\/+$/, "")}/n/${publicCode}`;
}
/** Definitive physical QR/NFC link. The code is a string, so leading zeros survive. */
export function platePermanentUrl(physicalCode: string, base: string = linkBase()) {
  return `${base.replace(/\/+$/, "")}/${physicalCode}`;
}
export function devicePermanentUrl(
  device: { physical_code?: string | null; public_code: string },
  base: string = linkBase(),
) {
  return device.physical_code
    ? platePermanentUrl(device.physical_code, base)
    : permanentUrl(device.public_code, base);
}
export const publicCodePattern = /^[a-f0-9]{32}$/;
export function normalizePhysicalCode(raw: string): string | null {
  const value = raw.trim();
  if (!/^\d{1,7}$/.test(value)) return null;
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < 1 || number > 9_999_999) return null;
  return String(number).padStart(6, "0");
}
export function isCanonicalPhysicalCode(raw: string) {
  return normalizePhysicalCode(raw) === raw;
}
export const physicalCodeSchema = z
  .string()
  .trim()
  .refine(
    isCanonicalPhysicalCode,
    "Usa un código entre 000001 y 9999999, con sus ceros iniciales.",
  );
export function nextPhysicalCode(codes: Array<string | null | undefined>) {
  const maximum = codes.reduce((max, code) => {
    const normalized = code ? normalizePhysicalCode(code) : null;
    return normalized ? Math.max(max, Number(normalized)) : max;
  }, 0);
  return normalizePhysicalCode(String(maximum + 1)) ?? "";
}
export const movementTypes = [
  "entrada",
  "salida",
  "asignacion",
  "instalacion",
  "devolucion",
  "mantenimiento",
] as const;
export const movementLabels: Record<(typeof movementTypes)[number], string> = {
  entrada: "Entrada",
  salida: "Salida / baja",
  asignacion: "Asignación",
  instalacion: "Instalación / activación",
  devolucion: "Devolución",
  mantenimiento: "Mantenimiento",
};
export const movementSchema = z.object({
  device_id: z.string().uuid(),
  movement: z.enum(movementTypes),
  business_id: z.string().uuid().nullable(),
  branch_id: z.string().uuid().nullable(),
  notes: z.string().trim().min(1, "Registra un motivo.").max(500),
  retire: z.boolean().default(true),
});
/** Legacy rule helper retained for compatibility checks. */
export function allowedMovements(
  status: string,
  assigned: boolean,
): (typeof movementTypes)[number][] {
  switch (status) {
    case "disponible":
      return assigned
        ? ["asignacion", "instalacion", "devolucion", "mantenimiento", "salida"]
        : ["asignacion", "instalacion", "mantenimiento", "salida"];
    case "activo":
      return ["devolucion", "mantenimiento", "salida"];
    case "mantenimiento":
      return ["instalacion", "devolucion", "salida"];
    case "desactivado":
      return ["entrada"];
    default:
      return [];
  }
}
/** Current plate rules: activation needs a destination; retired plates never return. */
export function allowedPlateMovements(
  status: string,
  assigned: boolean,
  retired: boolean,
  hasDestination: boolean,
): (typeof movementTypes)[number][] {
  if (retired) return [];
  switch (status) {
    case "disponible":
      return [
        ...(assigned ? ["asignacion" as const, "devolucion" as const] : ["asignacion" as const]),
        ...(hasDestination ? ["instalacion" as const] : []),
        "mantenimiento",
        "salida",
      ];
    case "activo":
      return ["devolucion", "mantenimiento", "salida"];
    case "mantenimiento":
      return [...(hasDestination ? ["instalacion" as const] : []), "devolucion", "salida"];
    case "desactivado":
      return ["entrada", ...(assigned && hasDestination ? ["instalacion" as const] : []), "salida"];
    default:
      return [];
  }
}
export type RedirectTarget = {
  status: string;
  destination: { destination_url: string; is_active: boolean } | null;
} | null;
export function resolveRedirect(
  target: RedirectTarget,
): { ok: true; url: string } | { ok: false; reason: "not_found" | "inactive" | "no_destination" } {
  if (!target) return { ok: false, reason: "not_found" };
  if (target.status !== "activo") return { ok: false, reason: "inactive" };
  if (
    !target.destination ||
    !target.destination.is_active ||
    !destinationUrl.safeParse(target.destination.destination_url).success
  )
    return { ok: false, reason: "no_destination" };
  return { ok: true, url: target.destination.destination_url };
}
export const destinationUrl = z
  .string()
  .trim()
  .url()
  .max(2048)
  .refine((value) => {
    try {
      const url = new URL(value);
      return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password;
    } catch {
      return false;
    }
  }, "Usa una URL HTTP o HTTPS sin credenciales.");
export function normalizeDestinationUrl(raw: string): string {
  const v = raw.trim();
  if (!v) return v;
  return /^[a-z][a-z0-9+.-]*:/i.test(v) ? v : `https://${v.replace(/^\/+/, "")}`;
}
export function needsInstallation(status: string, hasDestination: boolean) {
  return status === "disponible" && hasDestination;
}
export type PlateDisplayState =
  "disponible" | "pendiente" | "activa" | "inactiva" | "baja" | "mantenimiento";
export function plateDisplayState(
  device: { status: string; received_at?: string | null; retired_at?: string | null },
  hasDestination: boolean,
): PlateDisplayState {
  if (device.retired_at) return "baja";
  if (device.status === "desactivado") return "inactiva";
  if (device.status === "activo") return "activa";
  if (device.status === "mantenimiento") return "mantenimiento";
  if (device.received_at && !hasDestination) return "pendiente";
  return "disponible";
}
const text = z.string().trim().max(500);
const id = z.string().uuid();
const email = z.union([z.literal(""), z.email()]);
export const businessSchema = z.object({
  name: text.min(1),
  category: text,
  contact_name: text,
  phone: text,
  email,
  status: z.enum(["activo", "inactivo"]),
  notes: z.string().trim().max(2000).default(""),
});
export const branchSchema = z.object({
  name: text.min(1),
  business_id: id,
  address: text,
  city: text,
  state: text,
  postal_code: text,
  latitude: z.number().min(-90).max(90).nullable(),
  longitude: z.number().min(-180).max(180).nullable(),
  status: z.enum(["activo", "inactivo"]),
});
export const deviceSchema = z.object({
  device_type: z.enum(deviceTypes),
  business_id: id.nullable(),
  branch_id: id.nullable(),
  installation_location: text,
  status: z.enum(deviceStatuses),
  installed_at: z.iso.datetime().nullable(),
});
// Status, lot and reception/retirement dates never come from ordinary edits.
export const deviceEditSchema = deviceSchema
  .omit({ status: true, installed_at: true })
  .extend({ physical_code: physicalCodeSchema.nullable().optional() });
export const destinationSchema = z.object({
  device_id: id,
  destination_url: destinationUrl,
  destination_type: z.enum(destinationTypes),
  is_active: z.boolean(),
  requested_by: z.string().trim().max(150).default(""),
  channel: z.enum(["whatsapp", "llamada", "presencial", "otro"]).default("otro"),
  notes: z.string().trim().max(2000).default(""),
  request_id: z.string().uuid().nullable().optional(),
});
export const mutationSchema = z.discriminatedUnion("table", [
  z.object({ table: z.literal("businesses"), id: id.optional(), values: businessSchema }),
  z.object({ table: z.literal("branches"), id: id.optional(), values: branchSchema }),
  z.object({ table: z.literal("devices"), id: id.optional(), values: deviceEditSchema }),
  z.object({ table: z.literal("destinations"), id: id.optional(), values: destinationSchema }),
]);
export type Mutation = z.infer<typeof mutationSchema>;
export type EditableTable = Mutation["table"];
export function isInternalRole(role: string) {
  return role === "owner" || role === "operator";
}
export const namedCountSchema = z.array(z.object({ name: z.string(), total: z.number() }));
export const activitySchema = z.object({
  latest: z.string().nullable(),
  devices: z.array(
    z.object({ device_id: z.string(), last: z.string().nullable(), total: z.number() }),
  ),
});
export const summarySchema = z.object({
  businesses: z.number(),
  branches: z.number(),
  devices: z.number(),
  active: z.number(),
  available: z.number(),
  maintenance: z.number(),
  inactive: z.number(),
  retired: z.number(),
  pending: z.number(),
  no_activity: z.number(),
  redirects: z.number(),
  period_redirects: z.number(),
  week_redirects: z.number(),
  month_redirects: z.number(),
  daily: z.array(z.object({ day: z.string(), total: z.number() })),
  by_device: z.array(z.object({ internal_code: z.string(), total: z.number() })),
  by_business: namedCountSchema,
  by_branch: namedCountSchema,
  by_lot: namedCountSchema,
});
export const STATUS_ORDER = ["activo", "mantenimiento", "disponible", "desactivado"] as const;
export function dominantStatus(statuses: string[]) {
  return STATUS_ORDER.find((st) => statuses.includes(st)) ?? "desactivado";
}
