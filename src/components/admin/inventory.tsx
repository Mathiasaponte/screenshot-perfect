import { useState, type FormEvent } from 'react';
import { useSuspenseQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Package,Cpu,Wrench,CheckCircle2,ArrowLeftRight,Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog,DialogContent,DialogTitle,DialogDescription } from '@/components/ui/dialog';
import { workspaceOptions } from '@/lib/admin/query';
import { recordMovement } from '@/lib/admin/admin.functions';
import { allowedMovements, movementLabels, movementTypes } from '@/lib/admin/rules';
import { PageHeading,Stat,Section,Empty,Status,dateLabel } from './common';

type Movement = (typeof movementTypes)[number];
const label=(t:string)=>movementLabels[t as Movement]??t.charAt(0).toUpperCase()+t.slice(1);

export function Inventory(){
 const {data}=useSuspenseQuery(workspaceOptions());const s=data.summary;
 const [open,setOpen]=useState(false);
 const stock=data.devices.filter(d=>d.status==='disponible'&&!d.business_id);
 return <><PageHeading title="Inventario" description="Disponibilidad de hardware y trazabilidad de movimientos."><Button size="sm" onClick={()=>setOpen(true)} disabled={!data.devices.length}><ArrowLeftRight/>Registrar movimiento</Button></PageHeading>
 <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-6"><Stat label="Total de dispositivos" value={s.devices} icon={<Package size={17}/>} note="Registrados en inventario"/><Stat label="En almacén" value={stock.length} icon={<CheckCircle2 size={17}/>} note="Disponibles sin asignar"/><Stat label="Instalados" value={s.active} icon={<Cpu size={17}/>} note="Activos en establecimientos"/><Stat label="En mantenimiento" value={s.maintenance} icon={<Wrench size={17}/>} note="Pendientes de revisión"/></div>
 <Section title="Existencias disponibles" action={<span className="text-[10px] text-muted-foreground">{stock.length} en almacén</span>}>{stock.length?<div className="overflow-x-auto"><table className="data-table"><thead><tr><th>Dispositivo</th><th>Hardware</th><th>Estado</th><th>Alta</th></tr></thead><tbody>{stock.map(d=><tr key={d.id}><td className="font-mono text-primary">{d.internal_code}</td><td>{d.device_type}</td><td><Status status={d.status}/></td><td className="text-muted-foreground">{dateLabel(d.created_at)}</td></tr>)}</tbody></table></div>:<Empty title="Sin existencias en almacén" description="Los dispositivos disponibles y sin asignar aparecerán aquí."/>}</Section>
 <div className="h-6"/>
 <Section title="Historial de movimientos" action={<span className="text-[10px] text-muted-foreground">Últimos 100 movimientos</span>}>{data.movements.length?<div className="overflow-x-auto"><table className="data-table"><thead><tr><th>Dispositivo</th><th>Movimiento</th><th>Notas</th><th>Usuario</th><th>Fecha</th></tr></thead><tbody>{data.movements.map(m=><tr key={m.id}><td className="font-mono text-primary">{data.devices.find(d=>d.id===m.device_id)?.internal_code??'—'}</td><td>{label(m.movement_type)}</td><td className="text-muted-foreground">{m.notes||'Registro de dispositivo'}</td><td className="text-muted-foreground">{data.profiles.find(p=>p.id===m.created_by)?.full_name||'—'}</td><td className="text-muted-foreground">{dateLabel(m.created_at)}</td></tr>)}</tbody></table></div>:<Empty title="Sin movimientos de inventario" description="Las altas y los cambios de estado quedarán registrados aquí."/>}</Section>
 {open&&<MovementDialog onClose={()=>setOpen(false)}/>}</>;
}

function MovementDialog({onClose}:{onClose:()=>void}){
 const {data}=useSuspenseQuery(workspaceOptions());const qc=useQueryClient();const save=useServerFn(recordMovement);
 const [deviceId,setDeviceId]=useState(data.devices[0]?.id??'');const device=data.devices.find(d=>d.id===deviceId);
 const options=device?allowedMovements(device.status,Boolean(device.business_id)):[];
 const [movement,setMovement]=useState<Movement|''>('');const current=options.includes(movement as Movement)?movement as Movement:options[0];
 const [businessId,setBusinessId]=useState('');const [branchId,setBranchId]=useState('');const [notes,setNotes]=useState('');const [error,setError]=useState('');
 const needsPlace=current==='asignacion'||(current==='instalacion'&&!device?.business_id);
 const m=useMutation({mutationFn:save,onSuccess:async()=>{await qc.invalidateQueries({queryKey:['workspace']});toast.success('Movimiento registrado');onClose();},onError:(e)=>setError(e instanceof Error?e.message:'No se pudo registrar el movimiento.')});
 const submit=(e:FormEvent)=>{e.preventDefault();setError('');if(!device||!current)return;if(needsPlace&&!businessId){setError('Selecciona un establecimiento.');return;}m.mutate({data:{device_id:device.id,movement:current,business_id:needsPlace?businessId:null,branch_id:needsPlace&&branchId?branchId:null,notes}});};
 return <Dialog open onOpenChange={o=>{if(!o&&!m.isPending)onClose();}}><DialogContent><DialogTitle>Registrar movimiento</DialogTitle><DialogDescription>Solo se ofrecen movimientos válidos para el estado actual del dispositivo.</DialogDescription><form onSubmit={submit} className="space-y-4">
 <label className="field-label">Dispositivo<select className="select-input" value={deviceId} onChange={e=>setDeviceId(e.target.value)}>{data.devices.map(d=><option key={d.id} value={d.id}>{d.internal_code} · {d.status}</option>)}</select></label>
 <label className="field-label">Movimiento<select className="select-input" value={current??''} onChange={e=>setMovement(e.target.value as Movement)} disabled={!options.length}>{options.map(o=><option key={o} value={o}>{movementLabels[o]}</option>)}</select></label>
 {needsPlace&&<><label className="field-label">Establecimiento<select className="select-input" value={businessId} onChange={e=>{setBusinessId(e.target.value);setBranchId('');}}><option value="">Seleccionar…</option>{data.businesses.filter(b=>b.status==='activo').map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
 <label className="field-label">Sucursal (opcional)<select className="select-input" value={branchId} onChange={e=>setBranchId(e.target.value)} disabled={!businessId}><option value="">Sin sucursal</option>{data.branches.filter(b=>b.business_id===businessId).map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></label></>}
 <label className="field-label">Notas<Input value={notes} maxLength={500} onChange={e=>setNotes(e.target.value)}/></label>
 {error&&<p role="alert" className="text-destructive text-xs">{error}</p>}
 <div className="flex justify-end"><Button disabled={m.isPending||!current}>{m.isPending?<Loader2 className="animate-spin"/>:<ArrowLeftRight/>}Registrar</Button></div></form></DialogContent></Dialog>;
}
