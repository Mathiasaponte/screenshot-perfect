# NOMAA
- [x] Completar modelo operativo: notas de establecimientos, solicitudes e historial contextual de destinos y asignaciones.
- [x] Integrar solicitudes y trazabilidad en módulos privados existentes, conservando diseño.
- [x] Probar creación, asignación, devolución, reasignación y cambios de destino en SQL con rollback, permisos y enlaces inmutables.
- [ ] Verificar ciclo completo de escrituras por navegador en un entorno aislado (la única placa real está dada de baja; no se generaron placas de prueba persistentes).
- [x] Auditar y corregir permisos administrativos en servidor, RPC, RLS e interfaz, con pruebas.
- [x] Conservar ambas cuentas Owner del titular como excepción autorizada y bloquear Owners adicionales.
- [x] Conectar "Solicitar información" a WhatsApp (+52 55 5435 8319).
- [ ] Verificar go.nomaa.app respondiendo directamente (requiere quitar nomaa.app como dominio principal).
- [ ] Protección contra peticiones masivas en los enlaces públicos antes de distribuir placas.
