import { describe,it,expect } from 'vitest';
import { permanentUrl,destinationUrl,deviceSchema,mutationSchema,isInternalRole } from '@/lib/admin/rules';
describe('Device business rules',()=>{
 it('uses the required permanent NFC and QR URL',()=>{expect(permanentUrl('d0a2e60fbf664817835d36b3ba1924d1')).toBe('https://go.apontetech.com/n/d0a2e60fbf664817835d36b3ba1924d1');});
 it('destination edits never accept a public identifier change',()=>{const r=mutationSchema.parse({table:'destinations',values:{device_id:'5bf9b3de-3dc4-4b77-b5f2-ae4d998e8d44',destination_url:'https://example.com/menu',destination_type:'menú',is_active:true,public_code:'changed'}});expect(r.values).not.toHaveProperty('public_code');});
 it('accepts only the four operational states',()=>{const input={device_type:'NFC',business_id:null,branch_id:null,installation_location:'',installed_at:null};for(const status of ['disponible','activo','mantenimiento','desactivado'])expect(deviceSchema.safeParse({...input,status}).success).toBe(true);expect(deviceSchema.safeParse({...input,status:'borrado'}).success).toBe(false);});
 it('permits only valid HTTP or HTTPS destination URLs',()=>{expect(destinationUrl.safeParse('https://example.com/reviews').success).toBe(true);expect(destinationUrl.safeParse('javascript:alert(1)').success).toBe(false);expect(destinationUrl.safeParse('https://user:password@example.com').success).toBe(false);});
 it('allows only owner and operator internal roles',()=>{expect(isInternalRole('owner')).toBe(true);expect(isInternalRole('operator')).toBe(true);expect(isInternalRole('client')).toBe(false);});
});
