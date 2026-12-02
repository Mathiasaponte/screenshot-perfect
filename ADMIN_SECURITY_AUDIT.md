# NOMAA — Seguridad administrativa

## Resultado y alcance

Se revisaron las **nueve funciones administrativas** del servidor, las once tablas públicas y todas las funciones SQL públicas. Se aplicó `0010_administrative_role_security` sin modificar registros comerciales, el motor público, dominios, códigos físicos ni destinos.

**Decisión del titular:** conservar `mathiasaponte61@gmail.com` y `mathias.aponte@colegioalamoscancun.edu.mx` como Owner. Ambas cuentas pertenecen a la misma persona. Hay **dos cuentas Owner autorizadas**, como excepción expresa a la solicitud inicial de cuenta única; no se impuso un índice de Owner único ni se modificó permanentemente ningún rol existente. Sí se impiden nuevos Owners y varios roles por cuenta.

## Hallazgos y correcciones

| Hallazgo inicial | Corrección / evidencia |
|---|---|
| `getDeviceActivity`, `saveProfile` y `recordMovement` confiaban en el rol comprobado por RLS/RPC, pero no lo comprobaban explícitamente en el handler | Las nueve funciones ahora exigen sesión y `assertInternal()` antes de acceder a datos o realizar operaciones |
| `createStaff` y la pantalla permitían elegir Owner | Entrada estricta que solo acepta Operator; selector eliminado; autorización Owner antes de cargar el cliente privilegiado |
| Operator podía leer perfiles de todo el equipo | RLS permite Owner o titular interno; las consultas del servidor también filtran Operator por su propio identificador |
| Registro de creación de usuarios mediante INSERT denegado por RLS y error ignorado | `provision_operator` revalida Owner y asigna el rol; el trigger de auditoría escribe el rol y actor en la misma transacción |
| Privilegios de tabla excesivos | Se retiraron permisos anónimos en las once tablas, escrituras directas en tablas de historial/roles/lotes, edición de columnas sensibles de perfil y borrado directo de placas |
| Funciones de trigger ejecutables por PUBLIC/anon/authenticated | Se retiraron permisos innecesarios; se conserva su ejecución como triggers y el acceso de servicio |
| Varias cuentas Owner y posibilidad de más | Se conservan las dos autorizadas; trigger bloquea nuevas inserciones/promociones a Owner, incluso mediante escritura privilegiada |

Las RPC operativas ya verificaban el rol interno en la base de datos. La ausencia inicial de comprobación explícita en tres handlers **no se presenta como una filtración demostrada**.

## Permisos finales

| Capacidad | Owner (ambas cuentas autorizadas) | Operator | Sin sesión / sin rol interno |
|---|---|---|---|
| Negocios, sucursales, placas, destinos, lotes, inventario y estadísticas | Sí | Sí | No |
| Perfil y preferencias personales | Propios | Propios | No |
| Consultar equipo / crear Operators | Sí | No | No |
| Crear Owners adicionales o asignarse permisos directamente | No | No | No |
| Configuración crítica | Reservada a Owner | No | No |

No existe actualmente una pantalla o función de edición de configuración crítica. Las preferencias personales no son configuración crítica. No se añadió un editor genérico de roles ni se cambiaron las reglas de integridad de placas para otorgar “control total”.

Los procedimientos `is_internal`, `is_owner` y `normalize_physical_code` son auxiliares: comprobar un booleano de permisos propios o normalizar texto no expone registros administrativos. Las RPC que leen o modifican información comprueban autorización dentro de la función; una sesión sin rol no basta para ejecutarlas con éxito.

## Cliente privilegiado

En el módulo administrativo solo se utiliza para crear la cuenta y para retirar esa **cuenta recién creada** si falla la asignación. Se carga dentro del handler, después de verificar Owner con el cliente del solicitante. La asignación de Operator y su auditoría utilizan una RPC con cliente del solicitante y otra comprobación Owner en la base de datos.

Se comprueban tanto la creación como la asignación y la limpieza. Si la limpieza falla, no se informa de éxito y se indica que el Owner debe revisar la cuenta sin permisos. No se añaden claves ni se exponen credenciales. El uso privilegiado existente del motor público se dejó intacto.

## Archivos principales

- `src/lib/admin/admin.functions.ts`: permisos de todos los handlers, consultas limitadas y creación segura de Operators.
- `src/lib/admin/permissions.ts`: matriz de permisos y entrada estricta de creación de staff.
- `src/components/admin/settings.tsx`: solo creación Operator y gestión del equipo visible únicamente a Owner; conserva el diseño.
- `drizzle/migrations/0010_administrative_role_security.sql`: RLS, privilegios, rol único por cuenta, bloqueo de nuevos Owners, RPC y auditoría.
- `src/integrations/supabase/types.ts`: regenerado automáticamente; incluye `provision_operator`.
- `src/test/admin-permissions.test.ts` y `src/test/admin-handlers.test.ts`: reglas, denegaciones, permisos positivos y errores.
- `supabase/tests/admin_security.sql`: prueba real de base de datos con rollback intencionado.
- `AGENTS.md`, `roadmap.md`, archivo del plan aprobado y este informe: reglas técnicas y documentación.
- El proceso de migración también actualizó su diario/snapshot y normalizó el acceso a la variable existente en `drizzle.config.ts`, sin agregar credenciales.

## Pruebas ejecutadas

### Automáticas

`bunx vitest run --maxWorkers=2`: **95 pruebas aprobadas**, en seis archivos. Incluyen:
- Las nueve funciones: sesión ausente, rol interno ausente y fallo al comprobar el rol.
- Permisos positivos de Owner y Operator para cada función operativa.
- Operator no crea usuarios; Owner no puede enviar rol Owner ni parámetros extra.
- Consultas de perfiles/roles limitadas a Operator; Owner consulta equipo.
- Creación, fallo de asignación, limpieza y fallo de limpieza con servicios sustituidos en las pruebas.
- Pruebas existentes de placas, enlaces y navegación.

### Base de datos conectada

Se ejecutó el bloque conservado en `supabase/tests/admin_security.sql` mediante la herramienta privilegiada de consultas. Finalizó con **`PASS_ROLLBACK`**, una excepción deliberada que deshace todos los cambios temporales. No fue un error de las comprobaciones.

Se verificó:
- Anónimo no puede leer ninguna de las once tablas ni ejecutar `device_activity`.
- Sesión sin rol no lee filas en ninguna tabla y es rechazada por las ocho RPC de datos/operación: actividad, resumen, reserva, importación, registro de placa, recepción, movimiento y provisión.
- Operator lee solo su perfil y su rol, accede a los agregados, modifica únicamente su perfil permitido y no cambia correo, rol ni asigna usuarios.
- Owner asigna Operator y lee de vuelta el registro de auditoría con su actor correcto.
- El trigger bloquea una promoción privilegiada a Owner y el índice rechaza varios roles para una cuenta.
- Una consulta posterior confirmó que ambas cuentas siguen como Owner y que no quedaron las auditorías de prueba.

La primera ejecución con la conexión de solo lectura del sandbox fue rechazada al intentar preparar el rol temporal; después se ejecutó correctamente mediante la herramienta privilegiada. No se ampliaron permisos del sandbox.

### Navegador con sesión real

- Sin sesión, `/admin/configuracion` devuelve al acceso `/admin` y no muestra controles de usuarios.
- Con la cuenta Gmail Owner, Configuración abre y el diálogo ofrece únicamente Operator, sin selector de rol; no se envió el formulario ni se creó una cuenta real.
- Inicio abre con solicitudes administrativas reales y sin errores de página.
- Llamada real a `getDeviceActivity`: sin sesión devuelve Unauthorized; con Owner devuelve la estructura de actividad esperada.
- El último control automático del entorno indicó `build OK`.

## Límites y publicación

- **No se probó en navegador una sesión Operator real**; sus reglas se comprobaron en handlers y en SQL con un rol temporal deshecho.
- **No se creó una cuenta nueva de extremo a extremo**: el servicio de creación se sustituyó en pruebas; la RPC de asignación/auditoría sí se ejecutó y leyó de vuelta en la base de datos. No se afirma una comprobación completa de ese formulario.
- No se hizo una prueba de carga, un pentest ni una auditoría de infraestructura de hosting.
- La migración ya está aplicada en la base conectada. El código de servidor y la pantalla se verificaron en la vista previa y **no se publicaron automáticamente**; falta publicar para desplegar esos cambios de aplicación.
- Los pendientes anteriores de dominio directo y protección antiabuso de enlaces públicos quedan fuera de este trabajo, conforme a la prohibición de cambiar dominios o motor público.