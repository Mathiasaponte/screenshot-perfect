import { z } from 'zod';
export const deviceStatuses = ['disponible', 'activo', 'mantenimiento', 'desactivado'] as const;
export const deviceTypes = ['NFC', 'QR', 'NFC + QR'] as const;
export const destinationTypes = ['Google Reviews', 'WhatsApp', 'menú', 'reservaciones', 'sitio web', 'otro'] as const;
export const productionLinkBase = 'https://go.nomaa.app';
// One setting decides the link host; the /n/{public_code} path never changes, so moving to the production domain needs no reprinting logic changes.
// Links never fall back to the browser origin: every QR/NFC link uses the production redirect host.
export function checkLinkBase(raw: string | undefined): { base: string; ok: boolean; reason?: string } { const base = (raw?.trim() || productionLinkBase).replace(/\/+$/, ''); if (base !== productionLinkBase) return { base, ok: false, reason: `La dirección base configurada (${base}) no es ${productionLinkBase}.` }; return { base, ok: true }; }
export const linkBaseStatus = checkLinkBase(import.meta.env['VITE_PUBLIC_LINK_BASE'] as string | undefined);
export function linkBase(): string { return linkBaseStatus.base; }
export function permanentUrl(publicCode: string, base: string = linkBase()) { return `${base.replace(/\/+$/, '')}/n/${publicCode}`; }
export const publicCodePattern = /^[a-f0-9]{32}$/;
export const movementTypes = ['entrada','salida','asignacion','instalacion','devolucion','mantenimiento'] as const;
export const movementLabels: Record<(typeof movementTypes)[number], string> = { entrada:'Entrada', salida:'Salida / baja', asignacion:'Asignación', instalacion:'Instalación', devolucion:'Devolución', mantenimiento:'Mantenimiento' };
export const movementSchema = z.object({ device_id: z.string().uuid(), movement: z.enum(movementTypes), business_id: z.string().uuid().nullable(), branch_id: z.string().uuid().nullable(), notes: z.string().trim().max(500) });
/** Mirrors the database rule in record_inventory_movement so the panel only offers valid movements. */
export function allowedMovements(status: string, assigned: boolean): (typeof movementTypes)[number][] {
 switch (status) {
  case 'disponible': return assigned ? ['asignacion','instalacion','devolucion','mantenimiento','salida'] : ['asignacion','instalacion','mantenimiento','salida'];
  case 'activo': return ['devolucion','mantenimiento','salida'];
  case 'mantenimiento': return ['instalacion','devolucion','salida'];
  case 'desactivado': return ['entrada'];
  default: return [];
 }
}
/** Decides whether a public link may redirect. */
export type RedirectTarget = { status: string; destination: { destination_url: string; is_active: boolean } | null } | null;
export function resolveRedirect(target: RedirectTarget): { ok: true; url: string } | { ok: false; reason: 'not_found' | 'inactive' | 'no_destination' } {
 if (!target) return { ok: false, reason: 'not_found' };
 if (target.status !== 'activo') return { ok: false, reason: 'inactive' };
 if (!target.destination || !target.destination.is_active || !destinationUrl.safeParse(target.destination.destination_url).success) return { ok: false, reason: 'no_destination' };
 return { ok: true, url: target.destination.destination_url };
}
export const destinationUrl = z.string().trim().url().refine(value => { const url = new URL(value); return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password; }, 'Usa una URL HTTP o HTTPS sin credenciales.');
/** Adds https:// when a destination is typed as a bare domain; validation of the result is unchanged. */
export function normalizeDestinationUrl(raw: string): string { const v = raw.trim(); if (!v) return v; return /^[a-z][a-z0-9+.-]*:/i.test(v) ? v : `https://${v.replace(/^\/+/, '')}`; }
/** A device with a destination still redirects only after an 'instalacion' movement makes it active. */
export function needsInstallation(status: string, hasDestination: boolean) { return status === 'disponible' && hasDestination; }
const text = z.string().trim().max(500);
const id = z.string().uuid();
const email = z.union([z.literal(''), z.email()]);
export const businessSchema = z.object({ name: text.min(1), category: text, contact_name: text, phone: text, email, status: z.enum(['activo','inactivo']) });
export const branchSchema = z.object({ name:text.min(1), business_id:id, address:text,city:text,state:text,postal_code:text,latitude:z.number().min(-90).max(90).nullable(),longitude:z.number().min(-180).max(180).nullable(),status:z.enum(['activo','inactivo']) });
export const deviceSchema = z.object({ device_type:z.enum(deviceTypes),business_id:id.nullable(),branch_id:id.nullable(),installation_location:text,status:z.enum(deviceStatuses),installed_at:z.iso.datetime().nullable() });
// Status is never accepted from ordinary edits: it changes only through record_inventory_movement.
export const deviceEditSchema = deviceSchema.omit({ status: true });
export const destinationSchema = z.object({device_id:id,destination_url:destinationUrl,destination_type:z.enum(destinationTypes),is_active:z.boolean()});
export const mutationSchema = z.discriminatedUnion('table',[
 z.object({table:z.literal('businesses'),id:id.optional(),values:businessSchema}),
 z.object({table:z.literal('branches'),id:id.optional(),values:branchSchema}),
 z.object({table:z.literal('devices'),id:id.optional(),values:deviceEditSchema}),
 z.object({table:z.literal('destinations'),id:id.optional(),values:destinationSchema}),
]);
export type Mutation = z.infer<typeof mutationSchema>;
export type EditableTable = Mutation['table'];
export function isInternalRole(role: string) { return role==='owner' || role==='operator'; }
export const summarySchema = z.object({businesses:z.number(),branches:z.number(),devices:z.number(),active:z.number(),available:z.number(),maintenance:z.number(),inactive:z.number(),redirects:z.number(),period_redirects:z.number(),daily:z.array(z.object({day:z.string(),total:z.number()})),by_device:z.array(z.object({internal_code:z.string(),total:z.number()})),by_business:z.array(z.object({name:z.string(),total:z.number()}))});

/** Map locations show their most operational device state first. */
export const STATUS_ORDER = ['activo', 'mantenimiento', 'disponible', 'desactivado'] as const;
export function dominantStatus(statuses: string[]) { return STATUS_ORDER.find(st => statuses.includes(st)) ?? 'desactivado'; }
