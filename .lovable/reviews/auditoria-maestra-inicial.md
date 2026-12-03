# NOMAA — auditoría inicial comprobada

Fecha: 3 de diciembre de 2026 (UTC). Esta revisión precede a los cambios funcionales del documento maestro.

## Lo verificado

- **152 pruebas aprobadas**, en ocho archivos: handlers 93, dispositivos 20, placas 12, logística 11, permisos 7, modelo operativo 6, navegación 2 y contacto 1. Comando: `bunx vitest run --maxWorkers=2`.
- Los diez módulos privados abren con una sesión Owner real: Inicio, Establecimientos, Sucursales, Dispositivos, Lotes, Destinos, Solicitudes, Analytics, Inventario y Configuración. Sin errores JavaScript capturados ni desbordamiento horizontal en el recorrido de escritorio.
- La visita sin sesión a `/admin/analytics` termina en `/admin`.
- Los 16 handlers administrativos actuales incluyen autenticación y comprobación explícita `assertInternal()`. Crear Operator y autorizar reingreso definitivo también comprueban Owner. `getDeviceActivity` ya tiene la corrección solicitada anteriormente.
- Las 13 tablas públicas inspeccionadas tienen RLS y no conceden SELECT a `anon`. Las políticas de perfiles y roles limitan Operator a su propia cuenta; Owner puede leer el equipo. Las RPC operativas inspeccionadas no conceden EXECUTE a `anon`; los cuerpos conocidos comprueban membresía interna o Owner según la acción.
- Se mantienen dos cuentas Owner. No se cambiaron roles, registros ni permisos.
- Hay 11 dispositivos, uno retirado, ninguno activo, un lote y ninguna solicitud o asignación histórica registrada. Esto difiere de informes anteriores: no se supone que la base siga vacía.
- El registro exacto Nuestra casa bajo Casa Aqua existe, está activo, tiene coordenadas y no tiene dispositivos. No se consultan ni publican sus coordenadas en este informe.
- Última señal del entorno: `build OK`. No se ejecutó manualmente un build de producción.

## Problemas encontrados

1. **Mapa:** la lista incluye Nuestra casa, pero la fuente de puntos excluye sucursales sin dispositivos. Los clusters suman dispositivos, no sucursales. El estado visual deriva de dispositivos y puede confundir una sucursal activa sin placas con una inactiva. La validación geográfica de la fuente solo comprueba valores no nulos, no rangos ni finitud. El encabezado usa una referencia distinta al centro inicial.
2. **Acciones contextuales:** existen botones individuales de consulta/edición y operaciones, pero no integración de clic derecho ni menú táctil consistente en los módulos inspeccionados. No existe handler de eliminación: no se añadirá una acción ficticia de borrar.
3. **Landing:** permanece oscura; usa imágenes generadas de una placa vertical con soporte que no coincide con las fotografías adjuntas. Contiene el caption ilustrativo señalado, una demostración con código físico y un panel ilustrativo interno. El texto de cambio de destino parece ofrecer autoservicio. No hay FAQ ni precios del documento maestro.
4. **Contacto:** existe `salesContactUrl` centralizado, pero los CTA no incorporan mensajes según contexto.
5. **Documentación/CI:** README conserva “Screenshot Perfect”; no se encontró `.github` con un workflow. `.env` y `.env.production` están versionados; los nombres revisados son de configuración pública. Esto no constituye una auditoría completa del historial Git ni una garantía de ausencia de secretos.
6. **Lint:** `bunx eslint .` falla con **1009 errores de formato** (`prettier/prettier`) y nueve advertencias (`react-refresh/only-export-components`). No se detectó otra categoría de regla en ese resultado. La referencia histórica de lint sin errores no es válida hoy.
7. **Dominio:** las peticiones directas a `https://go.nomaa.app/000001` y `/9999999` responden **301 hacia nomaa.app**, no la respuesta del motor. No se modificó configuración de dominio.
8. **Insignia:** la configuración publicada devuelve `hide_badge: false`. Su retirada debe realizarse por configuración oficial, no CSS; requiere el permiso y plan correspondientes.
9. **Abuso:** no hay protección específica en el motor actual. Lovable Cloud no ofrece un limitador estándar; una solución a medida requiere confirmación del compromiso de rendimiento.

## Imágenes recibidas

- `placa.png`: fotografías reales de placas negras y azules, incluyendo reverso adhesivo.
- `image.png`: presentación de ambas variantes de placa.
- `descarga.jfif`: imagen de una placa azul.
- Posteriormente se recibió `10237a89-70e8-4127-aece-cb3a8bb98e7f.avif`: logotipo oficial de 512 × 512, blanco con transparencia, comprobado sobre fondo oscuro. Se conservará sin deformarlo ni redibujarlo.

## Lo que todavía no se verificó

- Guardados, ediciones y ciclo de solicitudes por navegador en un entorno aislado. No se crearon registros ficticios en producción ni se consumieron códigos permanentes para pruebas.
- Reejecución actual de los recorridos SQL con rollback para todas las reglas; consultar políticas y grants no sustituye probar llamadas como Operator, cuenta sin rol y anon.
- Lectura real de QR/NFC físicos y redirecciones de una placa activa: actualmente no hay dispositivos activos.
- Escaneo completo de seguridad/dependencias e historial del repositorio.
- Prueba del CI en GitHub y build/publicación de producción.
- El usuario confirmó posteriormente que la oferta de lanzamiento sigue vigente. El documento menciona primeros diez clientes y después diez unidades: no se inventará un contador de plazas restantes.

## Preservación

Hasta este informe no se modificaron código funcional, datos, dominios ni permisos. Las correcciones se ejecutarán por etapas, preservando identificadores, historia, compatibilidad y los dos Owner autorizados.

El usuario autorizó posteriormente una solución a medida contra abuso, aceptando el posible incremento de demora; queda por implementar y verificar, no se considera protección existente.