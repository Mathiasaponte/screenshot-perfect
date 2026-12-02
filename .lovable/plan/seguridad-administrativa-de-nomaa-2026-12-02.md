# Seguridad administrativa de NOMAA

## Hallazgos comprobados

La revisión abarcó las diez funciones administrativas de `src/lib/admin/admin.functions.ts`, los permisos reales de las once tablas públicas, las dieciocho funciones SQL públicas y la pantalla de Configuración.

### Correcto
- Las diez funciones del servidor exigen sesión mediante `requireSupabaseAuth`; el envío del token y la protección CSRF están configurados.
- Las RPC operativas comprueban `is_internal()` en la base de datos; `register_plate` delega en `import_plates`, que hace esa comprobación.
- Las once tablas tienen RLS habilitado. No hay políticas de lectura anónima.
- El cliente privilegiado de creación de usuarios se carga dentro del handler después de comprobar `is_owner()`. Las operaciones normales usan el cliente del usuario.
- Los roles están separados de los perfiles y no proceden de metadatos editables.

### Errores e inconsistencias
1. **Hay dos Owners**, no uno: `mathiasaponte61@gmail.com` y `mathias.aponte@colegioalamoscancun.edu.mx`. El índice actual permite varios Owners. Imponer unicidad sobre los datos actuales requiere cambiar uno de esos roles; se solicita autorización aparte.
2. **Se puede crear otro Owner**: `createStaff` acepta `owner` y la pantalla ofrece esa opción.
3. **Falta autorización interna explícita** en `getDeviceActivity`, `saveProfile` y `recordMovement`. Actualmente la RPC o RLS comprueba el rol, pero la capa del servidor no cumple la regla solicitada. Esto no demuestra una filtración actual.
4. **Perfiles de todo el equipo visibles para Operator**: `profiles_read` permite a cualquier rol interno leer todos los perfiles, y `getWorkspace` los solicita todos.
5. **Auditoría de creación de usuarios no fiable**: `createStaff` intenta insertar con el cliente del usuario en `audit_logs`, cuya RLS no permite INSERT, y no comprueba el resultado. Puede crear la cuenta sin guardar esa auditoría.
6. **Privilegios amplios**: `anon` tiene SELECT y `authenticated` tiene permisos CRUD sobre todas las tablas; RLS limita el uso, pero conviene reducir estos privilegios a los necesarios. Tres funciones de trigger mantienen EXECUTE para PUBLIC/anon/authenticated; no equivalen a RPC operativas utilizables, pero se retirará ese permiso innecesario.

### Límites de esta auditoría inicial
Los hallazgos anteriores se verificaron mediante código y consultas al catálogo y a roles actuales. Todavía no se han ejecutado pruebas de acceso negativo con sesión Operator/sin rol, ni se ha probado la creación de usuarios. No se considera suficiente ocultar botones o inspeccionar políticas para declarar protegido un flujo.

## Cambios propuestos
1. **Servidor:** aplicar la comprobación interna a las diez funciones; centralizar las comprobaciones de rol y los permisos compartidos. Crear usuarios únicamente con rol `operator`, rechazando explícitamente `owner` y parámetros no permitidos antes de cualquier acceso privilegiado. Comprobar todos los resultados de creación y limpieza.
2. **Interfaz:** conservar el diseño; quitar el selector Owner, mantener la creación de Operators solo para Owner, y limitar a Owner la sección de gestión del equipo. Operator conservará su propio perfil y preferencias, que no son ajustes críticos. Actualmente la plataforma muestra información de configuración, pero no tiene un editor de ajustes críticos; cualquier futuro editor necesitará autorización Owner en servidor.
3. **Base de datos, sin cambios destructivos:** ajustar RLS de perfiles para Owner/titular interno; limitar privilegios de tablas y funciones; explicitar que `is_internal()` solo admite los dos roles autorizados. Preservar las RPC operativas y sus reglas. Añadir auditoría automática de asignación de roles y proteger la creación de Owners adicionales.
4. **Owner único:** si se autoriza, convertir la cuenta institucional en Operator y añadir índice único de Owner, además de impedir múltiples roles para una cuenta. Si no se autoriza, bloquear nuevos Owners sin cambiar los existentes y dejar la unicidad pendiente; no afirmar que hay un único Owner.

## Permisos finales
| Acción | Owner | Operator | Sin rol o sin sesión |
|---|---|---|---|
| Operación diaria: negocios, sucursales, placas, destinos, inventario, lotes y estadísticas | Sí | Sí | No |
| Leer/editar perfil propio y preferencias personales | Sí | Sí | No |
| Consultar equipo y crear Operators | Sí | No | No |
| Crear otro Owner desde interfaz o función administrativa | No | No | No |
| Gestionar permisos y configuración crítica | Solo Owner; sin nuevas pantallas fuera del alcance | No | No |

El Owner tiene el máximo acceso administrativo, sujeto a los identificadores permanentes y las reglas de integridad ya existentes. No se incorporará un editor genérico de roles ni se alterarán placas, destinos o historial.

## Verificación
- Pruebas unitarias de cada regla de acceso y de todos los handlers administrativos, incluyendo denegación antes de consultas o acciones privilegiadas.
- Pruebas SQL con transacciones y rollback: RLS/RPC con sesión ausente, sin rol, Operator y Owner; escalada de permisos, unicidad y auditoría. Ninguna modificación de registros comerciales.
- Comprobación del panel con sesión real Owner y, si se dispone de una sesión Operator autorizada, recorrido de perfil y ausencia de gestión del equipo. No crear cuentas permanentes de prueba ni Operators reales sin autorización; indicar cualquier recorrido no verificado.
- Revisar errores del entorno y ejecutar pruebas existentes de placas y navegación para detectar regresiones. No probar redirecciones activas que añadan eventos a datos existentes.
- Entregar resumen de archivos, migración aplicada, permisos y evidencias, distinguiendo verificado de pendiente. Guardar las correcciones en Git, sin publicar automáticamente.

## Restricciones
No tocar motor público de redirecciones, dominios, códigos, destinos ni datos comerciales existentes. No eliminar tablas ni aplicar cambios destructivos. El cambio de rol existente queda condicionado a autorización expresa.