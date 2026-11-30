# Auditoría y finalización técnica — Aponte's Tech

Se trabaja sobre el panel actual: no cambian el diseño, el tema oscuro, la navegación ni los módulos. No se borra ningún dato.

## 1. Auditoría inicial (primer paso, antes de tocar nada)
- Revisar todos los módulos, las acciones de cada botón y formulario, las conexiones con la base de datos, las tablas, las relaciones, los índices y los permisos.
- Revisar los datos actuales antes de cualquier cambio en la base de datos.
- Corregir los errores encontrados durante el trabajo y dejarlos anotados en el informe final.

Lo que ya está comprobado: los registros de inventario, de eventos y de historial solo se pueden leer, porque no hay ninguna forma permitida de escribirlos desde el panel. Todavía no existe ninguna página pública de redirección.

## 2. Motor de redirecciones NFC + QR (prioridad máxima)
- Página pública `/n/CODIGO`, sin inicio de sesión. Busca el dispositivo por su código público y comprueba que esté activo y tenga un destino activo y válido (solo http/https). Registra el evento y redirige.
- Pantallas de error claras para tres casos: el código no existe, el dispositivo está desactivado o no tiene destino. Nunca muestran datos de clientes ni del panel.
- La dirección base de los enlaces sale de un único ajuste. Mientras go.apontetech.com no esté conectado, los enlaces se prueban en el dominio de desarrollo. Después basta con cambiar ese ajuste: el código público y la ruta `/n/CODIGO` no cambian.
- El código QR siempre contiene la dirección permanente, nunca el destino.

## 3. Identificadores
- Mantener los códigos internos secuenciales automáticos (AT-000001…) y los códigos públicos aleatorios, garantizando que no se repitan.
- Ninguno de los dos se puede escribir ni modificar a mano.

## 4. Seguridad y permisos
- Sin registro público. Solo owner puede crear usuarios internos, y operator gestiona la operación diaria.
- Nadie puede darse permisos de owner a sí mismo.
- Validación en el servidor de todas las entradas y direcciones web.
- La clave privada del servidor nunca llega al navegador.
- Revisar el análisis de seguridad de la base de datos y corregir lo que encuentre.

## 5. Destinos e historial
- Crear, editar, cambiar el tipo y desactivar destinos, con un solo destino activo por dispositivo.
- El historial guarda automáticamente el destino anterior, el nuevo, quién hizo el cambio y la fecha. Lo calcula el servidor, no el navegador.

## 6. Inventario
- Registrar entradas, salidas, asignaciones, instalaciones, devoluciones y mantenimiento desde el panel.
- Cada movimiento cambia el estado del dispositivo de forma coherente. No se permiten movimientos imposibles, por ejemplo instalar un dispositivo desactivado o devolver uno que ya está en almacén.
- Vista de existencias disponibles y del historial de movimientos.

## 7. Analítica real
- Total de redirecciones, redirecciones por periodo, por dispositivo y por establecimiento, actividad diaria y dispositivos más usados.
- Todo sale de los eventos de redirección registrados. Se habla de "aperturas" o "redirecciones", nunca de reseñas.

## 8. Validaciones
- La sucursal de un dispositivo debe pertenecer a su establecimiento.
- Los registros importantes se desactivan en lugar de borrarse.
- Mensajes de error comprensibles y actualización inmediata del panel.

## 9. Pruebas
- Pruebas automáticas de las reglas: secuencia de códigos, validación de direcciones y coherencia del inventario.
- Recorrido real en el navegador con una cuenta temporal, cubriendo los 13 escenarios: establecimiento → sucursal → dispositivo → dirección y QR → destino → redirección → cambio de destino → misma dirección con el nuevo destino → dispositivo desactivado → usuario sin permisos → estadísticas.
- Después se eliminan los datos de prueba.

## 10. Informe final
Cuatro apartados: Corregido, Implementado, Pendiente de configuración externa (por ejemplo DNS de go.apontetech.com) y Pruebas, solo con resultados reales.

## Detalles técnicos
- Ruta de servidor `src/routes/n/$code.ts`, porque `/n/*` debe ser pública en el sitio publicado. Si el proxy de publicación exige el prefijo `/api/public/`, se usa `src/routes/api/public/n/$code.ts` y una reescritura. Lectura con el cliente de servidor privilegiado cargado dentro del manejador y limitada a `destination_url`; inserción en `device_events` ('redirect'); respuesta 302 con `Cache-Control: no-store`.
- Migración aditiva: índices únicos sobre `internal_code` y `public_code` (después de comprobar que no hay duplicados), índice parcial único de destino activo por dispositivo, índices en `device_events(device_id, occurred_at)`, disparador de validación de sucursal/establecimiento si falta, y función `SECURITY DEFINER` `record_inventory_movement` con comprobación de `is_internal()` y transiciones de estado válidas.
- Base de enlaces desde `VITE_PUBLIC_LINK_BASE`, con el origen de desarrollo como valor predeterminado.
- Actualizar en AGENTS.md la regla que reservaba el resolver para el futuro.
