# Adaptación a placas físicas QR + NFC
- [x] Auditar arquitectura, datos, rutas, permisos y dominio sin modificar registros reales.
- [x] Añadir códigos físicos consecutivos permanentes y lotes con reglas de integridad.
- [x] Asociar 000001 a AT-000013 sin cambiar sus identificadores, destino ni historial.
- [x] Admitir `/CODIGO` y conservar `/n/CODIGO_ANTERIOR`, con eventos y analítica ampliada.
- [x] Adaptar Placas/Inventario, lotes, exportación e importación CSV sin sobrescribir datos.
- [x] Añadir y ejecutar pruebas de reglas, base de datos, navegador y enlaces públicos locales.
- [ ] Servir go.nomaa.app sin salto al dominio principal: DNS, HTTPS y ruta publicada verificados; pendiente que el owner desactive «primary» en nomaa.app.
- [x] Entregar reporte de arquitectura, reutilización, cambios, migraciones, pruebas y pendientes.
