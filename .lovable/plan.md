# Recuperar el acceso al panel

## Causa confirmada
Lovable Cloud, que guarda las cuentas y los datos, está en pausa. Mientras siga así, ningún acceso funciona: ni con correo y contraseña, ni con Google o Lovable. Por eso sale "No pudimos iniciar sesión". Tu contraseña y tus datos no tienen nada que ver con el problema. Además, mientras esté en pausa, las placas públicas tampoco pueden llevar a sus destinos.

## Pasos
1. Reactivar Lovable Cloud y esperar a que esté listo.
2. Revisar que tu cuenta de Owner exista y tenga su rol.
3. Entrar a /admin en el navegador de pruebas para confirmar que la pantalla de acceso responde y que una placa activa vuelve a llevar a su destino.
4. Si después de reactivar tu contraseña no funciona, usar "¿Olvidaste tu contraseña?" para crear una nueva. No se cambia ninguna cuenta a mano.

## Detalles técnicos
- El estado lo da supabase--cloud_status, que hoy dice "paused". No hay registros de acceso en los últimos 7 días porque las solicitudes no llegan al servicio.
- La reanudación usa supabase--resume. Luego se revisa con cloud_status hasta que esté "ACTIVE_HEALTHY".
- No se modifica código del panel, del acceso ni de las placas.
