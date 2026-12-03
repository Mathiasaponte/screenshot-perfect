# NOMAA — finalización del proyecto existente

## Auditoría inicial

- Las **152 pruebas actuales pasan** y los diez módulos abren con sesión Owner; la visita privada sin sesión vuelve al acceso.
- Los 16 handlers ya comprueban membresía interna; las 13 tablas inspeccionadas tienen RLS y no permiten lectura anónima. La ejecución real de todos los permisos todavía requiere pruebas adicionales.
- El mapa omite sucursales sin placas y los clusters cuentan dispositivos. Nuestra casa existe bajo Casa Aqua y debe quedar identificada únicamente como sucursal de prueba, sin alterar sus datos.
- La página comercial sigue oscura, usa un producto ilustrativo distinto al adjunto y muestra información interna. Faltan FAQ, precios y mensajes de WhatsApp por contexto.
- README genérico, CI ausente y lint con 1009 errores de formato y nueve advertencias.
- **go.nomaa.app responde 301 hacia nomaa.app**; la insignia publicada sigue habilitada. No se cambiaron dominios ni configuración de publicación.

Informe inicial completo: `.lovable/reviews/auditoria-maestra-inicial.md`.

## 1. Administrador y mapa

- Conservar módulos, tema oscuro y mecanismos de guardado existentes; corregir solo problemas comprobados.
- Mostrar todas las sucursales con coordenadas válidas, una por punto; clusters que cuenten sucursales. Separar estado operativo, disponibilidad geográfica y cantidad/estado de placas.
- Alinear latitud/longitud en fuente, ficha y controles, manteniendo coordenadas reales y orden longitud–latitud.
- Mejorar fichas y contraste del mapa. Mostrar la marca de prueba solo en la sucursal Nuestra casa de Casa Aqua; jamás publicar ubicación residencial.
- Integrar clic derecho y botón de tres puntos con acciones reales en establecimientos, sucursales, dispositivos, destinos, lotes e inventario. Soportar teclado, Escape, cierre exterior y límites de pantalla.
- Añadir acciones del marcador y creación de sucursal desde un punto del mapa mediante el formulario normal y confirmación; nunca escribir por una interacción accidental.
- No habilitar borrados inseguros. Mantener inactivación/baja e historial; si se añade eliminación, comprobar dependencias y permisos también en servidor y base.

## 2. Seguridad, redirecciones y calidad

- Reejecutar pruebas de roles/RPC/RLS con rollback, además de pruebas unitarias y navegación. Mantener ambos Owner autorizados y creación exclusiva de Operator.
- Revisar secretos actuales sin mostrar valores; proteger nuevas variables privadas en `.gitignore` sin romper configuración pública. Revisar dependencias y hallazgos antes de modificar permisos.
- Conservar motor e identificadores; probar códigos inexistentes, inactivos, destinos inválidos, caché y compatibilidad heredada sin inventar eventos ni activar placas reales para pruebas.
- Implementar la protección a medida contra abuso autorizada por el usuario: no existe un limitador estándar en Lovable Cloud. Verificar límites sin bloquear el uso normal, sin almacenar IP sin protección y sin estado en memoria del servidor.
- Documentar el 301 de go.nomaa.app y el remedio de configuración separado; **no cambiar DNS, dominio principal ni producción sin autorización**.
- Resolver errores reales y formato sin debilitar pruebas. Añadir pruebas concretas para nuevas reglas geográficas, clusters y permisos.

## 3. Documentación y CI

- Sustituir README genérico por documentación pública de NOMAA, arquitectura, desarrollo, variables por nombre, pruebas y publicación, sin procedimientos privados ni secretos.
- Preparar GitHub Actions con instalación reproducible, pruebas limitadas en concurrencia, revisión de código y build cuando disponga de configuración pública necesaria. No afirmar que el workflow ejecutó hasta observarlo.
- Mantener `roadmap.md` e informe final con evidencias y bloqueos reales.

## 4. Página comercial

- Aislar la paleta clara indicada en `.landing`, manteniendo intacto el tema administrativo.
- Usar las fotografías reales adjuntas mediante el flujo de assets; retirar imágenes de producto ficticio, caption incorrecto, panel ilustrativo y códigos internos.
- Conservar el logotipo oficial AVIF recibido y verificado: es blanco con transparencia; mostrarlo sobre un fondo que lo haga legible, sin deformar ni redibujar.
- Completar producto, NFC/QR, posibilidades con énfasis en opiniones honestas de Google, compra en cuatro pasos, cambios atendidos por NOMAA, acompañamiento, FAQ y footer.
- Reutilizar `salesContactUrl` y mensajes codificados según compra, precio, funcionamiento o cambio.
- Mostrar la oferta de $249 MXN para los primeros diez clientes, confirmada vigente, y explicar $299 MXN para nuevos clientes posteriores; no inventar plazas restantes, escasez, envío ni garantías.
- Configurar metadatos solicitados e imagen social real en la ruta pública, tipografía coherente y movimiento reducido.
- Retirar la insignia mediante configuración oficial y permiso correspondiente, no ocultarla con CSS.

## Verificación y entrega

- Probar escritorio, tablet y móvil, formularios, menús, mapa, clusters y WhatsApp; revisar consola y solicitudes.
- Las escrituras completas por navegador necesitan un entorno aislado: producción no recibirá datos de ejemplo ni códigos de prueba permanentes.
- Entregar informe A–G: hallazgos, archivos, estado por módulo, página comercial, pruebas reales, producción y pendientes.
- Separar implementado, probado localmente, probado en entorno aislado y publicado. **No publicar automáticamente.**

## Información y autorizaciones pendientes

1. Entorno aislado para verificar guardados completos sin afectar producción.
2. Cambios de dominio/publicación únicamente con autorización específica, si posteriormente se solicitan.

Confirmaciones recibidas: logotipo AVIF oficial, oferta de lanzamiento vigente y autorización de protección contra abuso a medida.

## Detalles técnicos

Preservar TanStack Start, funciones autenticadas con cliente del llamador y RPC/triggers existentes. Reutilizar Radix para menús y controles del sistema de diseño. Centralizar generación/validación de puntos del mapa en un módulo browser-safe testeable. Toda modificación de esquema será aditiva mediante la herramienta de migraciones, con grants/RLS y pruebas; nunca editar archivos generados ni implementar límites en memoria del servidor. Mantener activos y contenido público separados de datos privados.