import { describe,it,expect } from 'vitest';
import { resolveRedirect,allowedMovements,publicCodePattern,permanentUrl,destinationUrl,deviceSchema,mutationSchema,isInternalRole,dominantStatus } from '@/lib/admin/rules';
describe('Device business rules',()=>{
 it('uses the required permanent NFC and QR URL',()=>{expect(permanentUrl('d0a2e60fbf664817835d36b3ba1924d1','https://go.nomaa.app')).toBe('https://go.nomaa.app/n/d0a2e60fbf664817835d36b3ba1924d1');});
 it('destination edits never accept a public identifier change',()=>{const r=mutationSchema.parse({table:'destinations',values:{device_id:'5bf9b3de-3dc4-4b77-b5f2-ae4d998e8d44',destination_url:'https://example.com/menu',destination_type:'menú',is_active:true,public_code:'changed'}});expect(r.values).not.toHaveProperty('public_code');});
 it('accepts only the four operational states',()=>{const input={device_type:'NFC',business_id:null,branch_id:null,installation_location:'',installed_at:null};for(const status of ['disponible','activo','mantenimiento','desactivado'])expect(deviceSchema.safeParse({...input,status}).success).toBe(true);expect(deviceSchema.safeParse({...input,status:'borrado'}).success).toBe(false);});
 it('permits only valid HTTP or HTTPS destination URLs',()=>{expect(destinationUrl.safeParse('https://example.com/reviews').success).toBe(true);expect(destinationUrl.safeParse('javascript:alert(1)').success).toBe(false);expect(destinationUrl.safeParse('https://user:password@example.com').success).toBe(false);});
 it('allows only owner and operator internal roles',()=>{expect(isInternalRole('owner')).toBe(true);expect(isInternalRole('operator')).toBe(true);expect(isInternalRole('client')).toBe(false);});
 it('keeps the same /n/ path when the link domain changes',()=>{expect(permanentUrl('abc','https://dev.example.app/')).toBe('https://dev.example.app/n/abc');});
 it('redirects only active devices with an active valid destination',()=>{
  expect(resolveRedirect(null)).toEqual({ok:false,reason:'not_found'});
  expect(resolveRedirect({status:'desactivado',destination:{destination_url:'https://a.com',is_active:true}})).toEqual({ok:false,reason:'inactive'});
  expect(resolveRedirect({status:'activo',destination:null})).toEqual({ok:false,reason:'no_destination'});
  expect(resolveRedirect({status:'activo',destination:{destination_url:'https://a.com',is_active:false}})).toEqual({ok:false,reason:'no_destination'});
  expect(resolveRedirect({status:'activo',destination:{destination_url:'javascript:alert(1)',is_active:true}})).toEqual({ok:false,reason:'no_destination'});
  expect(resolveRedirect({status:'activo',destination:{destination_url:'https://a.com/r',is_active:true}})).toEqual({ok:true,url:'https://a.com/r'});
 });
 it('only offers consistent inventory movements',()=>{expect(allowedMovements('activo',true)).not.toContain('instalacion');expect(allowedMovements('desactivado',false)).toEqual(['entrada']);expect(allowedMovements('disponible',false)).not.toContain('devolucion');});
 it('accepts only unguessable 32-character public codes',()=>{expect(publicCodePattern.test('d0a2e60fbf664817835d36b3ba1924d1')).toBe(true);expect(publicCodePattern.test('AT-000001')).toBe(false);});
 it('a shared location shows its most operational device state',()=>{expect(dominantStatus(['disponible','activo'])).toBe('activo');expect(dominantStatus(['desactivado','mantenimiento'])).toBe('mantenimiento');expect(dominantStatus(['desactivado','disponible'])).toBe('disponible');});
 it('never redirects to a dangerous or credentialed stored destination',()=>{expect(resolveRedirect({status:'activo',destination:{destination_url:'javascript:alert(1)',is_active:true}})).toEqual({ok:false,reason:'no_destination'});expect(resolveRedirect({status:'activo',destination:{destination_url:'https://a:b@example.com',is_active:true}})).toEqual({ok:false,reason:'no_destination'});});
 it('ordinary device edits cannot change the status',()=>{const r=mutationSchema.parse({table:'devices',id:'5bf9b3de-3dc4-4b77-b5f2-ae4d998e8d44',values:{device_type:'NFC',business_id:null,branch_id:null,installation_location:'',installed_at:null,status:'activo'}});expect(r.values).not.toHaveProperty('status');});
 it('a written-off device can only re-enter the warehouse, and an installed one can be written off',()=>{expect(allowedMovements('desactivado',true)).toEqual(['entrada']);expect(allowedMovements('activo',true)).toContain('salida');});
});
import { checkLinkBase } from '@/lib/admin/rules';
describe('production link base',()=>{
 it('defaults to go.nomaa.app when unset',()=>{expect(checkLinkBase(undefined)).toEqual({base:'https://go.nomaa.app',ok:true});});
 it('accepts go.nomaa.app with trailing slash',()=>{expect(checkLinkBase('https://go.nomaa.app/ ').ok).toBe(true);});
 it('blocks production QR for any other host',()=>{expect(checkLinkBase('https://nomaa.app').ok).toBe(false);expect(checkLinkBase('http://go.nomaa.app').ok).toBe(false);});
});
import { normalizeDestinationUrl,needsInstallation } from '@/lib/admin/rules';
describe('destination entry',()=>{
 it('adds https:// to a bare domain and accepts it',()=>{const u=normalizeDestinationUrl(' peakparfums.lovable.app ');expect(u).toBe('https://peakparfums.lovable.app');expect(destinationUrl.safeParse(u).success).toBe(true);});
 it('keeps a full https URL unchanged',()=>{expect(normalizeDestinationUrl('https://peakparfums.lovable.app')).toBe('https://peakparfums.lovable.app');});
 it('still rejects dangerous or credentialed URLs after normalising',()=>{expect(destinationUrl.safeParse(normalizeDestinationUrl('javascript:alert(1)')).success).toBe(false);expect(destinationUrl.safeParse(normalizeDestinationUrl('user:pw@example.com')).success).toBe(false);});
 it('an available device with a destination still needs installation',()=>{expect(needsInstallation('disponible',true)).toBe(true);expect(needsInstallation('activo',true)).toBe(false);});
});
