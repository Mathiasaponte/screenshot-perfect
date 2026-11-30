import { createFileRoute,redirect } from '@tanstack/react-router';
// Old home path kept as a permanent redirect to INICIO.
export const Route=createFileRoute('/_authenticated/overview')({beforeLoad:()=>{throw redirect({to:'/inicio',statusCode:301});}});
