import { useEffect,useState } from 'react';
import QRCode from 'qrcode';
import { Copy,Download } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog,DialogContent,DialogTitle,DialogDescription } from '@/components/ui/dialog';
import { permanentUrl } from '@/lib/admin/rules';
export function QrDialog({code,publicCode,onClose}:{code:string;publicCode:string;onClose:()=>void}){const [image,setImage]=useState('');const url=permanentUrl(publicCode);useEffect(()=>{let active=true;QRCode.toDataURL(url,{width:700,margin:3,errorCorrectionLevel:'H'}).then(result=>{if(active)setImage(result);}).catch(()=>toast.error('No se pudo generar el QR'));return()=>{active=false;};},[url]);return <Dialog open onOpenChange={open=>{if(!open)onClose();}}><DialogContent><DialogTitle>Código QR · {code}</DialogTitle><DialogDescription>Enlace permanente NFC + QR</DialogDescription>{image&&<img src={image} alt={`Código QR para ${code}`} className="w-60 h-60 mx-auto rounded-md"/>}<p className="font-mono text-xs break-all bg-secondary p-3 rounded-md">{url}</p><div className="flex flex-wrap gap-2 justify-end"><Button variant="outline" onClick={async()=>{try{await navigator.clipboard.writeText(url);toast.success('Enlace copiado');}catch{toast.error('No se pudo copiar el enlace');}}}><Copy/>Copiar enlace</Button><Button asChild disabled={!image}><a href={image} download={`${code}.png`}><Download/>Descargar QR</a></Button></div></DialogContent></Dialog>;}
