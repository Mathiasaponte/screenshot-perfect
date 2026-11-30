import { createFileRoute } from '@tanstack/react-router';
import { Records } from '@/components/admin/records';
import { pageHead } from '@/lib/admin/meta';
export const Route=createFileRoute('/_authenticated/establecimientos')({head:()=>pageHead('Establecimientos','Establecimientos de establecimientos y dispositivos NFC y QR en Aponte’s Tech.'),component:()=> <Records table="businesses"/>});
