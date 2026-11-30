import { createFileRoute } from '@tanstack/react-router';
import { pageHead } from '@/lib/admin/meta';
import { Auth } from '@/components/admin/auth';
export const Route=createFileRoute('/auth')({head:()=>pageHead('Acceso privado','Acceso del equipo interno de Aponte’s Tech.'),component:Auth});
