# NOMAA — Inventario, Lotes y Analytics

## Implementado
- **Lotes:** identificador/rango/cantidad permanentes; proveedor; costo total en MXN; unitario calculado como total/cantidad; pedido, producción estimada, envío y primera recepción; siete estados; notas y documentación mediante enlaces HTTP/HTTPS. Costos/fechas desconocidos quedan vacíos, no se inventan.
- **Recepción:** cada placa recibida registra un movimiento. La primera recepción del lote guarda fecha UTC y cambia a recibido parcialmente; al completar la cantidad cambia a recibido completo. El cierre solo admite lotes completamente recibidos. No se aceptan retrocesos de estado, recepción duplicada ni modificaciones de rango/identidad.
- **Inventario:** búsquedas y filtros para disponibles físicamente recibidas, asignadas, activas, devueltas, mantenimiento, desactivadas temporalmente y retiradas definitivamente. Las reservas sin recepción no se cuentan como existencias físicas disponibles. Las categorías asignada/activa pueden solaparse; devuelta identifica el último movimiento, no borra devoluciones históricas.
- **Movimientos:** historial completo, páginas de 50 y filtro por placa. Nuevos registros capturan estado anterior/nuevo, fecha, operador y motivo. Campos antiguos desconocidos permanecen sin reconstruir. Los movimientos no pueden modificarse ni borrarse.
- **Reingreso especial:** únicamente Owner con casilla explícita y motivo; vuelve al almacén sin asignación, conserva identificadores/lote e historial y exige un nuevo destino antes de instalar. Operator no puede autorizarlo, ni mediante RPC directa. La baja anterior permanece en los movimientos y asignaciones cerradas.
- **Analytics:** fechas inclusivas UTC y establecimiento; total histórico, total del periodo, última actividad histórica, placas sin actividad en el periodo; evolución por día, semana calendario y mes; distribución por establecimiento, sucursal, placa y lote. La atribución procede del contexto guardado en el evento, no del negocio actual de una placa reasignada. Contexto antiguo desconocido aparece como no registrado. Solo cuenta eventos de redirección y no inventa una separación QR/NFC.
- Ambos roles internos gestionan lotes, operación ordinaria y consultas. Las cuatro nuevas funciones del servidor requieren sesión y validación de rol; las RPC validan rol internamente. La excepción de reingreso comprueba Owner en ambos niveles y en los triggers de protección.
- No se añadieron pagos, facturación, cuentas de clientes ni cambios de dominios, redirecciones públicas, códigos o destinos existentes.

## Archivos
- Migraciones aditivas `0013` a `0016`: datos del lote, estado/contexto de movimientos, recepción, validaciones y agregado Analytics.
- `src/lib/admin/logistics.ts`: validadores, categorías, estados y resultados agregados.
- `admin.functions.ts`, `query.ts`, `rules.ts`, `permissions.ts`: consultas/mutaciones autenticadas, historial paginado y permiso especial.
- `lots.tsx`, `lot-editor.tsx`, `inventory.tsx`, `inventory-history.tsx`, `analytics.tsx`: ampliación de los módulos y formularios existentes.
- Rutas privadas Inventario, Analytics y Lotes: carga inicial y metadatos específicos.
- Pruebas `logistics.test.ts`, `admin-handlers.test.ts`, `supabase/tests/logistics_analytics.sql`; adaptación de fixture en `operating_access.sql` a recepción obligatoria.
- Tipos regenerados automáticamente; reglas técnicas y tareas actualizadas.

## Verificación
- **152 pruebas automáticas pasaron** en ocho archivos (`bunx vitest run --maxWorkers=2`). Cubren permisos, moneda/costo calculado, códigos con ceros, categorías, motivo obligatorio, reingreso autorizado, fechas, handlers y reglas anteriores.
- Revisión de código de archivos modificados sin errores ni advertencias.
- SQL `logistics_analytics.sql` llegó a `PASS_ROLLBACK` tras costos, estados, recepción parcial/completa, duplicados, rango inmutable, asignación/instalación/devolución/reasignación, estados/operador/motivo, reingreso Owner, rechazo de Operator y cambios directos, agregados y fronteras UTC. El marcador deliberadamente deshace toda la prueba.
- Datos antes/después: una placa, cero lotes, diez eventos y cuatro movimientos originales. No quedan fixtures y se conservan ambas cuentas Owner.
- Navegador con sesión Owner real: filtros de inventario y por placa, autorización especial cancelada, reserva `000002` cancelada, Analytics por fechas/establecimiento y modos semana/mes; opción sin actividad. Ningún formulario de escritura se guardó en producción.
- Escritorio y teléfono: tres módulos visibles, sin desbordamiento de página ni errores JavaScript. Analytics sin sesión vuelve al acceso privado.

## Pendientes y límites
- Falta probar **guardar y releer el formulario de lote y las escrituras de inventario mediante navegador** en una base aislada o con placas operativas autorizadas. Solo existe una placa real retirada, sin lotes; no se ocuparon códigos ni se reactivó esa placa para probar. Las mutaciones y sus resultados sí se probaron en SQL con rollback, no en el formulario completo.
- La documentación utiliza enlaces; no se añadió carga de archivos. La fecha de recepción del lote corresponde a su primera recepción física; las fechas de cada placa se mantienen individualmente.
- Los cambios de datos/validaciones ya están en la base conectada; la aplicación está en vista previa y falta publicar.
- Permanecen fuera de este pedido la verificación del dominio de enlaces y protección contra peticiones masivas, ya registradas como pendientes anteriores.