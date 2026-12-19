# NOMAA
- [x] Completar datos de proveedor, costos MXN, fechas, estados y documentación por enlaces de lotes.
- [x] Completar consultas de inventario e historial con estados y motivo; reingreso definitivo exclusivo del Owner.
- [x] Añadir Analytics por fechas/establecimiento y evolución diaria, semanal y mensual, sin separar QR/NFC.
- [x] Verificar permisos, transiciones y agregados en SQL con rollback; módulos y filtros en navegador; 152 pruebas automáticas.
- [x] Completar modelo operativo: notas de establecimientos, solicitudes e historial contextual de destinos y asignaciones.
- [x] Integrar solicitudes y trazabilidad en módulos privados existentes, conservando diseño.
- [x] Probar creación, asignación, devolución, reasignación y cambios de destino en SQL con rollback, permisos y enlaces inmutables.
- [ ] Verificar ciclo completo de escrituras por navegador en un entorno aislado (la única placa real está dada de baja; no se generaron placas de prueba persistentes).
- [x] Auditar y corregir permisos administrativos en servidor, RPC, RLS e interfaz, con pruebas.
- [x] Conservar ambas cuentas Owner del titular como excepción autorizada y bloquear Owners adicionales.
- [x] Conectar "Solicitar información" a WhatsApp (+52 55 5435 8319).
- [ ] Verificar go.nomaa.app respondiendo directamente (requiere quitar nomaa.app como dominio principal).
- [x] Protección contra peticiones masivas en los enlaces públicos (30 aperturas por minuto por visitante, sin bloquear si el contador falla).

## Documento maestro — diciembre de 2026
- [x] Auditar estado actual: 152 pruebas ejecutadas, navegación Owner de diez módulos y revisión de permisos SQL.
- [ ] Corregir mapa: todas las sucursales válidas, clusters de sucursales, estados independientes y ficha de prueba solo para Nuestra casa.
- [ ] Integrar acciones contextuales de escritorio, teclado y móvil en registros, lotes, inventario y mapa.
- [ ] Completar verificaciones de formularios y persistencia sin introducir datos ficticios en producción; requiere entorno aislado.
- [ ] Completar revisión de seguridad y redirecciones; protección a medida autorizada, sin cambiar dominios sin autorización específica.
- [ ] Corregir revisión de formato, documentar NOMAA y preparar CI reproducible sin secretos.
- [ ] Rediseñar landing clara con fotografías reales y contacto centralizado; logotipo AVIF recibido y verificado, oferta de $249 MXN confirmada vigente.
- [ ] Verificar escritorio/móvil, elaborar informe final y distinguir código probado de producción; no publicar automáticamente.

## SEO — diciembre de 2026
- [x] Comprobar HTML público, título, descripción, canónico, datos estructurados y sitemap en vista previa y nomaa.app.
- [x] Verificar fotografías, preguntas frecuentes, contacto WhatsApp y ausencia de desbordamiento en móvil.
- [x] Corregir el logotipo de la organización en los datos estructurados y evitar afirmar fabricación local no confirmada.

## Migración a Supabase propio
- [ ] Exportar base completa, cuentas y archivos de Lovable Cloud; bloqueado hasta disponer de créditos y reactivar el servicio.
- [ ] Restaurar y configurar el destino; pendiente de confirmar el proyecto de Supabase del titular y recibir la exportación.
- [ ] Verificar cuentas, roles, historiales, panel y enlaces permanentes antes de cambiar la conexión; depende de la restauración. No eliminar el origen.

## Auditoría comercial y de producto — 17 de diciembre de 2026
- [x] Página pública: paleta blanco, negro y azul cobalto; imagen principal sin recuadro gris; botón «Solicitar información»; acceso a «Cambiar destino» en el menú.
- [x] Retirar «sin mensualidades» (promesa no aprobada); precios $249/$299 MXN reconfirmados por el titular.
- [x] Panel: recorrido de los diez módulos en escritorio y móvil sin errores; corregidos el título «Placas/Sucursales registradas» y el solapamiento de indicadores del mapa en móvil.
- [x] Panel privado: conservar el diseño oscuro; el titular confirmó que la paleta clara aplica solo a la página pública.
- [ ] Fotografías reales de una placa instalada en mostrador y mesa (las envía el titular).
