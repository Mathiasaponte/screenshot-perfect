import { createFileRoute } from '@tanstack/react-router';
import { Settings } from '@/components/admin/settings';
import { pageHead } from '@/lib/admin/meta';
export const Route=createFileRoute('/_authenticated/configuracion')({head:()=>pageHead('Configuración','Configuración de establecimientos y dispositivos NFC y QR en Aponte’s Tech.'),component:Settings});
