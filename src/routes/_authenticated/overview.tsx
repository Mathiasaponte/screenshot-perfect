import { createFileRoute } from '@tanstack/react-router';
import { Overview } from '@/components/admin/overview';
import { pageHead } from '@/lib/admin/meta';
export const Route=createFileRoute('/_authenticated/overview')({head:()=>pageHead('Overview','Overview de establecimientos y dispositivos NFC y QR en Aponte’s Tech.'),component:Overview});
