import { createFileRoute } from '@tanstack/react-router';
import { Records } from '@/components/admin/records';
import { pageHead } from '@/lib/admin/meta';
export const Route=createFileRoute('/admin/_authenticated/sucursales')({head:()=>pageHead('Sucursales','Sucursales de establecimientos y dispositivos NFC y QR en NOMAA.'),component:()=> <Records table="branches"/>});
