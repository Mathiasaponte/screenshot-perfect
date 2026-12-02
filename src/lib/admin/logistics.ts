import { z } from "zod";
import { destinationUrl } from "./rules";

export const lotStates = [
  "reservado",
  "pedido",
  "produccion",
  "enviado",
  "recibido_parcial",
  "recibido_completo",
  "cerrado",
] as const;
export const lotStateLabels: Record<(typeof lotStates)[number], string> = {
  reservado: "Reservado",
  pedido: "Pedido realizado",
  produccion: "En producción",
  enviado: "Enviado",
  recibido_parcial: "Recibido parcialmente",
  recibido_completo: "Recibido completo",
  cerrado: "Cerrado",
};
export const lotDetailsSchema = z.object({
  lot_id: z.string().uuid(),
  supplier: z.string().trim().max(150),
  cost_total: z.number().min(0).nullable(),
  ordered_on: z.iso.date().nullable(),
  production_due_on: z.iso.date().nullable(),
  shipped_on: z.iso.date().nullable(),
  status: z.enum(lotStates),
  notes: z.string().trim().max(2000),
  documentation: z.array(destinationUrl).max(20),
});
export function unitCost(total: number | null, quantity: number) {
  return total === null || quantity <= 0 ? null : total / quantity;
}
export const inventoryFilters = {
  todos: "Todas",
  disponible: "Disponibles",
  asignada: "Asignadas",
  activa: "Activas",
  devuelta: "Devueltas",
  mantenimiento: "Mantenimiento",
  desactivada: "Desactivadas",
  retirada: "Retiradas definitivamente",
} as const;
export type InventoryFilter = keyof typeof inventoryFilters;
export function inventoryMatches(
  d: {
    status: string;
    business_id: string | null;
    retired_at: string | null;
    received_at: string | null;
    last_movement: string | null;
  },
  filter: InventoryFilter,
) {
  if (filter === "todos") return true;
  if (filter === "retirada") return Boolean(d.retired_at);
  if (d.retired_at) return false;
  switch (filter) {
    case "disponible":
      return d.status === "disponible" && !d.business_id && Boolean(d.received_at);
    case "asignada":
      return Boolean(d.business_id);
    case "activa":
      return d.status === "activo";
    case "devuelta":
      return d.last_movement === "devolucion";
    case "mantenimiento":
      return d.status === "mantenimiento";
    case "desactivada":
      return d.status === "desactivado";
  }
}
export const inventoryHistorySchema = z.object({
  page: z.number().int().min(0).default(0),
  device_id: z.string().uuid().nullable().default(null),
});
export const reinstateSchema = z.object({
  device_id: z.string().uuid(),
  reason: z.string().trim().min(1).max(500),
  authorize: z.literal(true),
});
export const analyticsFiltersSchema = z
  .object({
    from: z.iso.date(),
    to: z.iso.date(),
    business_id: z.string().uuid().nullable().default(null),
  })
  .refine((v) => v.from <= v.to, "La fecha final debe ser posterior o igual a la inicial.");
export type AnalyticsFilters = z.infer<typeof analyticsFiltersSchema>;
export function defaultAnalyticsRange(): AnalyticsFilters {
  const end = new Date();
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - 29);
  return {
    from: start.toISOString().slice(0, 10),
    to: end.toISOString().slice(0, 10),
    business_id: null,
  };
}
const series = z.array(z.object({ day: z.string(), total: z.number() }));
const counts = z.array(
  z.object({ id: z.string().nullable(), name: z.string(), total: z.number() }),
);
export const analyticsReportSchema = z.object({
  total: z.number(),
  period: z.number(),
  latest: z.string().nullable(),
  no_activity: z.number(),
  daily: series,
  weekly: series,
  monthly: series,
  by_device: z.array(
    z.object({
      device_id: z.string(),
      code: z.string(),
      total: z.number(),
      last: z.string().nullable(),
      retired_at: z.string().nullable(),
      business_id: z.string().nullable(),
    }),
  ),
  by_business: counts,
  by_branch: counts,
  by_lot: counts,
});
