# Diagnóstico: QR de AT-000013 sigue mostrando "Dispositivo inactivo"

## Lo que muestran los datos reales (solo lectura)
- Dispositivo AT-000013 (QR, código público 6a4df99f…434f): establecimiento "pizza" y sucursal "pizza" bien relacionados.
- Destino guardado correctamente: https://peakparfums.lovable.app, tipo "sitio web", activo (07:51 UTC).
- Movimientos registrados: entrada → asignación. Estado actual: **disponible**.
- Sin errores de consola ni respuestas fallidas del backend en la sesión.

## Causa exacta
1. **El QR muestra "inactivo" porque el dispositivo nunca se instaló.** "Asignación" lo vincula al establecimiento pero lo deja en "disponible"; solo el movimiento **Instalación** lo pasa a "activo". El motor de `/n/:code` lee ese mismo estado de la misma tabla y solo redirige con estado "activo". Funciona según lo diseñado.
2. **"Pon una URL" no viene de la app**: es el aviso nativo del navegador en un campo de tipo URL. Aparece cuando el texto no empieza por `https://` (p. ej. `peakparfums.lovable.app`) o lleva espacios. El backend no rechazó nada: el segundo intento se guardó.

## Para conseguir la redirección (sin tocar datos a mano)
En Inventario → Registrar movimiento → AT-000013 → **Instalación**. Después el mismo QR redirigirá a https://peakparfums.lovable.app y contará una apertura.

## Corrección segura propuesta (solo usabilidad, sin quitar validaciones)
- Campo de destino: si el usuario escribe un dominio sin `https://`, añadirlo automáticamente antes de validar; mensaje propio en español en lugar del aviso del navegador. La validación del servidor (solo HTTP/HTTPS, sin credenciales) se mantiene.
- En Dispositivos/Inventario: mostrar junto al estado "disponible" con destino un aviso "Falta registrar Instalación para activar el enlace".
- Prueba de regresión: normalizar `peakparfums.lovable.app` → `https://peakparfums.lovable.app` y aceptarla; seguir rechazando `javascript:` y URLs con credenciales.

## Detalles técnicos
- Normalización en una función pura de `src/lib/admin/rules.ts`, usada por `record-editor.tsx` antes de `mutationSchema.parse`; input `type="text"` con `inputMode="url"` para evitar el aviso nativo.
- Sin migraciones; `record_inventory_movement` y `resolveRedirect` no cambian.
- Verificación: prueba unitaria + recorrido en navegador del editor de destinos.
