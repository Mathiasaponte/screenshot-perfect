import { createFileRoute } from '@tanstack/react-router';
import { Inventory } from '@/components/admin/inventory';
import { pageHead } from '@/lib/admin/meta';
export const Route=createFileRoute('/_authenticated/inventario')({head:()=>pageHead('Inventario','Inventario de establecimientos y dispositivos NFC y QR en Aponte’s Tech.'),component:Inventory});
