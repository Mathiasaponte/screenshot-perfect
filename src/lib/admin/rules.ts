import { z } from 'zod';
export const deviceStatuses = ['disponible', 'activo', 'mantenimiento', 'desactivado'] as const;
export const deviceTypes = ['NFC', 'QR', 'NFC + QR'] as const;
export const destinationTypes = ['Google Reviews', 'WhatsApp', 'menú', 'reservaciones', 'sitio web', 'otro'] as const;
export function permanentUrl(publicCode: string) { return `https://go.apontetech.com/n/${publicCode}`; }
export const destinationUrl = z.string().trim().url().refine(value => { const url = new URL(value); return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password; }, 'Usa una URL HTTP o HTTPS sin credenciales.');
const text = z.string().trim().max(500);
const id = z.string().uuid();
const email = z.union([z.literal(''), z.email()]);
export const businessSchema = z.object({ name: text.min(1), category: text, contact_name: text, phone: text, email, status: z.enum(['activo','inactivo']) });
export const branchSchema = z.object({ name:text.min(1), business_id:id, address:text,city:text,state:text,postal_code:text,latitude:z.number().min(-90).max(90).nullable(),longitude:z.number().min(-180).max(180).nullable(),status:z.enum(['activo','inactivo']) });
export const deviceSchema = z.object({ device_type:z.enum(deviceTypes),business_id:id.nullable(),branch_id:id.nullable(),installation_location:text,status:z.enum(deviceStatuses),installed_at:z.iso.datetime().nullable() });
export const destinationSchema = z.object({device_id:id,destination_url:destinationUrl,destination_type:z.enum(destinationTypes),is_active:z.boolean()});
export const mutationSchema = z.discriminatedUnion('table',[
 z.object({table:z.literal('businesses'),id:id.optional(),values:businessSchema}),
 z.object({table:z.literal('branches'),id:id.optional(),values:branchSchema}),
 z.object({table:z.literal('devices'),id:id.optional(),values:deviceSchema}),
 z.object({table:z.literal('destinations'),id:id.optional(),values:destinationSchema}),
]);
export type Mutation = z.infer<typeof mutationSchema>;
export type EditableTable = Mutation['table'];
export function isInternalRole(role: string) { return role==='owner' || role==='operator'; }
export const summarySchema = z.object({businesses:z.number(),branches:z.number(),devices:z.number(),active:z.number(),available:z.number(),maintenance:z.number(),inactive:z.number(),redirects:z.number(),period_redirects:z.number(),daily:z.array(z.object({day:z.string(),total:z.number()})),by_device:z.array(z.object({internal_code:z.string(),total:z.number()})),by_business:z.array(z.object({name:z.string(),total:z.number()}))});
