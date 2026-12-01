# Plan 028

1. Reutilizar coordinator/adapter/UI y pruebas existentes; escribir regresiones RED.
2. Traducir display_name y phone del getUser verificado a contrato propio de datos
   personales sugeridos; validar, completar solo perfil inexistente, conservar roles.
3. Persistir propósito signup sin secretos nuevos. Distinguirlo de OAuth pendiente
   y recuperación. Revalidar en background sin resolver/desmontar la pantalla pública;
   deduplicar peticiones y preservar los fences de logout/callback/cuenta.
4. Una presentación Web de confirmación con AuthWebShell; callback automático y
   recuperación segura mediante login/reintento, nunca segundo formulario Web.
5. Plantilla HTML accesible y manifest operativo SMTP. Preparar aplicación futura;
   no tocar configuración del contenedor activo ni reiniciar servicios.
6. Pruebas focalizadas y calidad; diagnóstico privado de cuenta solo si los accesos
   existentes permiten identificarla inequívocamente. Registrar límites y aceptación.

Sin cambio de esquema o nueva API. Datos propios no son autorización. No mecanismo
de token_hash/verifyOtp alternativo que convierta un callback en bypass PKCE.
