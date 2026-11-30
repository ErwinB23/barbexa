# Fotografía única en contexto profesional —29/11/2026

Implementación local Web. Mi cuenta, Perfil profesional y avatar del espacio
profesional consumen el mismo PersonalPhotoContext y editor020. No se guarda una
segunda foto ni se concede a administradores gestión de imágenes ajenas.

Lectura para clientes en el perfil/tarjeta profesional del detalle de barbería:
comando read-professional-photo con barbershopId/barberId, contrato cerrado sin
userId. Edge verifica actor y usa RPC restringida a service_role; requiere perfil
y membresía activos, horario y publicación published/paused, como booking_catalog.
Resuelve personal_profile_image por la cuenta del profesional. PNG QR intacto;
foto WebP/no-store, buckets privados y sin URLs firmadas públicas. Las imágenes
temporales se revocan al salir y no se aceptan respuestas de contextos anteriores.

Migración de función/ACL20261129181659_professional_personal_photo_read:30locales.
Justificada antes de aplicar porque el contrato previo solo leía al titular.
Sin tabla, bucket, columna ni cambios de datos. Respaldo privado y44tablas de
negocio idénticas antes/después de aplicar. Auth comparado con dump: únicamente
updated_at cambiado por sesión activa, sin cambios de identidades/credenciales.

Pruebas: SQL en clon sin red y rollback (misma imagen, actualización/retirada,
perfil/membresía inactivos, publicación draft, shop/perfil cruzados y grants).
HTTP/Auth/Storage real: bytes idénticos entre lectura propia y de cliente,
rechazo401/400/404 a identidad arbitraria/cambio de shop, imagen original no
sobrescrita y QR sigue PNG autorizado. Si no había foto se usó fixture sintético
y se retiró con CAS, conservando sus evidencias. No se editaron datos originales.

52Deno de imágenes,14Node componentes/transporte y4OpenAPI aprobados; tipos,
lint y checkers de arquitectura cliente/servidor/formato aprobados. Componentes
SSR verifican consumo del mismo contexto y cambios de URL/ausencia en ambos
editores; no constituyen aceptación visual. Crudos privados:
`.artifacts/020-professional-photo/` (sql-final.log, server-final.log,
regressions-final.log, http/d487ffed-e08b-4c8f-ad5f-4cd69fe53277/result.json).

Comprobación manual: desde Mi cuenta guardar foto; en Mi espacio profesional →
Perfil profesional debe aparecer la misma. Sustituirla allí y volver a Mi cuenta:
avatar actualizado. Como cliente abrir detalle de la barbería → profesionales:
misma imagen del profesional visible. Retirar desde cualquiera de los editores,
confirmar/guardar y volver a consultar: fallback sin foto. Recargar cuando se use
otra sesión/dispositivo para consultar la versión persistida; no se implementó
push de actualizaciones a pestañas remotas. Mantener pendiente aceptación manual.

Sin Cloud/OAuth/Resend/k6/Android/Playwright, commits ni push. Clon detenido,
volúmenes intactos y Edge local recargado. No se implementaron galerías de barbería.
