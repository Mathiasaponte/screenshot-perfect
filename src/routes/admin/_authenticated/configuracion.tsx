import { createFileRoute } from '@tanstack/react-router';
import { Settings } from '@/components/admin/settings';
import { pageHead } from '@/lib/admin/meta';
export const Route=createFileRoute('/admin/_authenticated/configuracion')({head:()=>pageHead('Configuración','Configuración de establecimientos y dispositivos NFC y QR en NOMAA.'),component:Settings});
