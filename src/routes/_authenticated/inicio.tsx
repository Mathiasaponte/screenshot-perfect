import { createFileRoute } from '@tanstack/react-router';
import { InicioMap } from '@/components/admin/inicio-map';
import { pageHead } from '@/lib/admin/meta';
export const Route=createFileRoute('/_authenticated/inicio')({head:()=>pageHead('Inicio','Centro de operaciones de Aponte’s Tech en Cancún.'),component:InicioMap});
