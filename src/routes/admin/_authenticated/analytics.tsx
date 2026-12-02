import { createFileRoute } from '@tanstack/react-router';
import { Analytics } from '@/components/admin/analytics';
import { pageHead } from '@/lib/admin/meta';
export const Route=createFileRoute('/admin/_authenticated/analytics')({head:()=>pageHead('Analytics','Analytics de establecimientos y dispositivos NFC y QR en NOMAA.'),component:Analytics});
