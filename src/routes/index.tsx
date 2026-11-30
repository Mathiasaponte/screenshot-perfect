import { createFileRoute,redirect } from '@tanstack/react-router';
import { pageHead } from '@/lib/admin/meta';
export const Route=createFileRoute('/')({head:()=>pageHead('Panel privado','Administración privada de establecimientos, dispositivos NFC y QR.'),beforeLoad:()=>{throw redirect({to:'/overview'});}});
