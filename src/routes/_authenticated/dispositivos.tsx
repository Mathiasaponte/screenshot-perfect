import { createFileRoute } from '@tanstack/react-router';
import { Records } from '@/components/admin/records';
import { pageHead } from '@/lib/admin/meta';
export const Route=createFileRoute('/_authenticated/dispositivos')({validateSearch:(search:Record<string,unknown>):{nuevo?:boolean}=>search['nuevo']===true||search['nuevo']==='true'?{nuevo:true}:{},head:()=>pageHead('Dispositivos','Dispositivos de establecimientos y dispositivos NFC y QR en Aponte’s Tech.'),component:()=> <Records table="devices" createInitially={Boolean(Route.useSearch().nuevo)}/>});
