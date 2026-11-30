# 026 — Contrato operativo

- Frontend: HTTPS barbexastyle.online; www solo redirección. Backend exacto https://vuoncrtkkkquvddunrxx.supabase.co. LOCAL autorizado se conserva separado. Ningún host dinámico recibido de usuario/entorno sin validar.
- Públicos existentes para build de producción: EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY, EXPO_PUBLIC_WEB_ORIGIN, EXPO_PUBLIC_CLOUD_BACKEND_REVISION; EXPO_PUBLIC_ENABLE_GOOGLE y flags de capacidades verificadas según composición. EXPO_NO_DOTENV=1 evita cargar configuración de estación. APP_VARIANT no habilita HTTP de desarrollo en release. La clave publicable no concede autoridad.
- Servidor: SUPABASE_URL y claves integradas/privadas; BARBERIA_ALLOWED_ORIGINS, flags actuales de autoridad/resumen/invitaciones y BARBEXA_IMAGE_ASSETS_ENABLED. No imprimir valores ni trasladarlos a EXPO_PUBLIC_. Inventario privado separa nombres/presencia de valores. SMTP Auth y entrega administrativa son contratos distintos; conservar entrega in-app existente donde corresponda.
- Auth: Site URL productiva y callbacks /auth/callback y /auth/reset-password explícitos. Mantener Google/Resend y orígenes de desarrollo solo si siguen autorizados. No wildcardCloud ni redirectdestino libre.
- Storage: image-staging/image-assets privados; mismas rutas cerradas, validación por propósito y lectura contextual. No URL pública indiscriminada ni service_role cliente.
- Mantenimiento: invocación de servidor, método/comando exactos, autenticación compatible con gateway y secreto protegido. Ceroentrada de rutas arbitrarias. Usar cola019; leases y validación de referencias dominan el borrado. Cron no habilitado en fase1.
- Backups: SQL y Storage tienen aceptación independiente; sin bytes de Storage no se acepta recuperación de imágenes. Con0 objetosCloud se registra manifiesto vacío, no se importa el Storage local.
- Git/CD: migracionesCloud nunca desde PRno confiable; publicación protegida yversiones correlacionadas. Tokens de gestión no son credenciales de ejecución del producto.

## Mantenimiento: credenciales independientes

Cloud requiere `BARBEXA_IMAGE_MAINTENANCE_JWT`: JWT service_role existente, emitido por Supabase para el proyecto autorizado, habilitado y vigente. No usar `sb_secret_*` ni el PAT de despliegue en Authorization. `verify_jwt` permanece activo; el handler compara la credencial configurada y exige además `BARBEXA_IMAGE_MAINTENANCE_SECRET`. La clave moderna de RPC/Storage no cambia. Sin JWT explícito válido, mantenimiento falla cerrado sin deshabilitar las operaciones normales de imágenes.

No se generan JWT privilegiados ni se reactivan claves. Revocar globalmente el JWT heredado exige deshabilitar/rotar las claves heredadas del proyecto (impacto compartido). Para detener únicamente mantenimiento: desprogramar el job, retirar su JWT configurado y rotar el secreto adicional; esto no se presenta como revocación global del JWT. El PAT temporal se revoca al completar despliegue/configuración; Cron nunca lo utiliza.
