# NOMAA — Modelo operativo

## Implementado
- Se reutilizan establecimientos, sucursales, placas, destinos, historial de destinos e inventario. Establecimientos incorpora notas.
- Se añaden únicamente `device_assignments` (intervalos de asignación) y `change_requests` (peticiones del cliente).
- Asignaciones, devoluciones y reasignaciones se realizan mediante el movimiento de inventario existente. El editor ordinario no cambia establecimiento/sucursal de una placa.
- Cada devolución cierra la asignación anterior, mantiene todas las filas históricas, deja la placa disponible sin establecimiento/sucursal y desactiva el destino anterior sin borrar su URL.
- La nueva asignación conserva código físico, código público anterior, URL permanente y lote. Antes de instalar, el operador confirma un destino para la nueva asignación.
- Destinos registra URL anterior/nueva, contexto de establecimiento/sucursal, placa, fecha/hora, operador, solicitante conocido, canal y notas. Cambios directos compatibles también generan historial y una solicitud aplicada de canal “otro”, sin inventar solicitante.
- Solicitudes se registran pendientes y pueden aplicarse o cancelarse sin borrar su registro. Una solicitud de otra asignación o anterior al último cambio de URL se rechaza.
- Aplicar un destino, atender su solicitud y guardar el historial se hace en una transacción. El historial no admite borrado; las asignaciones cerradas no admiten modificación.
- Los historiales de cada placa se consultan por páginas de 50, sin depender de los últimos 100 movimientos globales.
- No se crean cuentas ni portales para clientes. Owner y Operator realizan la operación; mantienen sus límites de permisos anteriores.

## Datos anteriores
No se reconstruyen asignaciones pasadas ni se atribuyen solicitantes/canales desconocidos. La migración permite registrar un punto inicial conocido para asignaciones actuales no retiradas, con fecha de incorporación del historial, no con una fecha histórica inventada. La única placa existente, `000001` / `AT-000013`, está retirada: no se creó una asignación vigente para ella.

Los dos cambios de destino anteriores permanecen intactos. Sus identificadores de operador se conservan, aunque falten los nuevos campos de contexto. Las nuevas solicitudes y asignaciones tienen los campos completos desde ahora.

## Cambios principales
- `drizzle/migrations/0011_operating_assignments_and_change_requests.sql`: tablas, campos de contexto, RLS, triggers y RPC.
- `drizzle/migrations/0012_tighten_operating_history_grants.sql`: elimina permisos directos sobrantes de las tablas nuevas; el equipo solo consulta filas y escribe mediante RPC/triggers.
- `src/lib/admin/admin.functions.ts`: solicitudes, cancelación, historial paginado y destino atómico, siempre con sesión y rol interno.
- `src/lib/admin/rules.ts`, `operations.ts`: notas, metadatos de solicitud y validaciones.
- `src/components/admin/requests.tsx`, `plate-trace.tsx`: seguimiento de solicitudes e historial por placa.
- `record-editor.tsx`, `records.tsx`, `inventory.tsx`, `shell.tsx`: integración manteniendo el diseño.
- `/admin/solicitudes`: nueva ruta protegida con metadatos propios y exclusión de indexación.
- Tipos y árbol de rutas regenerados automáticamente; reglas técnicas actualizadas en `AGENTS.md`.

## Verificación
- **118 pruebas automáticas aprobadas** con `bunx vitest run --maxWorkers=2`: permisos, mutaciones, canales, solicitantes, notas, paginación y reglas anteriores de placas/enlaces.
- `supabase/tests/operating_model.sql` ejecutado en la base conectada con resultado deliberado `PASS_ROLLBACK`: creación, asignación A, petición y cambio de URL, devolución, cierre de asignación, reasignación B, rechazo del destino anterior activo, rechazo de petición de A, cancelación, nuevo destino e instalación B, códigos permanentes, snapshots y prohibición de borrar historia.
- `supabase/tests/operating_access.sql`, también con `PASS_ROLLBACK`: Operator creó/aplicó una solicitud y leyó su historial mediante RPC autorizadas; se bloquearon escrituras directas, borrado, lectura anónima y acceso sin rol. El rol temporal se deshizo y ambas cuentas existentes conservaron Owner.
- La prueba no avanzó la secuencia de códigos internos: usó un identificador explícito y deshizo todas las filas temporales.
- Consulta posterior: solicitudes 0, asignaciones 0, historial anterior 2; ninguna placa ni establecimiento de prueba persistente. La placa existente mantiene código y baja definitiva.
- Navegador con sesión Owner real: Solicitudes, filtros, notas de establecimiento, campos de petición del destino, historial anterior de placa y editor con asignación bloqueada. No se guardaron cambios en datos reales.
- Escritorio 1278×881 y móvil 390×844: sin desbordamiento de página ni errores de JavaScript; acceso sin sesión a Solicitudes devuelve al inicio de sesión.
- Revisión de código sin errores; una advertencia de refresco rápido ya existente afecta al export compartido de `record-editor.tsx`.

## Límites
El ciclo de escrituras completo se verificó en SQL con rollback, **no mediante formularios del navegador**. La base real solo contiene una placa retirada, por lo que no se inventaron placas disponibles ni se ocuparon códigos comerciales para probar botones. Esa verificación requiere una versión de pruebas con base aislada o una placa operativa autorizada.

La migración ya está aplicada a la base conectada. Los cambios de aplicación están comprobados en la vista previa; falta publicar. No se modificaron dominios, motor de redirección pública, URLs permanentes ni destinos existentes, y no se eliminó historial.