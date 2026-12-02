import { z } from "zod";
import { destinationUrl, normalizeDestinationUrl } from "./rules";

export const requestChannels = ["whatsapp", "llamada", "presencial", "otro"] as const;
export const channelLabels: Record<(typeof requestChannels)[number], string> = {
  whatsapp: "WhatsApp",
  llamada: "Llamada",
  presencial: "Presencial",
  otro: "Otro",
};
export const requestStatusLabels: Record<string, string> = {
  pendiente: "Pendiente",
  aplicada: "Aplicada",
  cancelada: "Cancelada",
};
export const requestSchema = z.strictObject({
  device_id: z.string().uuid(),
  requested_url: z.preprocess(
    (value) => (typeof value === "string" ? normalizeDestinationUrl(value) : value),
    destinationUrl,
  ),
  requested_by: z.string().trim().max(150).default(""),
  channel: z.enum(requestChannels).default("otro"),
  notes: z.string().trim().max(2000).default(""),
});
export const traceSchema = z.object({
  device_id: z.string().uuid(),
  page: z.number().int().min(0).default(0),
});
export function dateTimeLabel(value: string | null) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("es", { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(value),
  );
}
