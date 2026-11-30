# Plan 024

Reutilizar Auth, PostgREST, autorización de actor y `private.booking_care`.
Una tabla privada de opiniones vinculada a cuenta/barbería/reserva y recibos
privados por operación. RLS de defensa y ACL sin acceso directo; RPC con identidad
JWT y search_path vacío. Listado contextual entrega solo proyección comercial
segura, promedio/conteo del conjunto y páginas de 20, sin duplicar perfiles.
Escritura atómica, FK, PK compuesta, revisión CAS y bloqueo por cuenta/barbería.

Núcleo independiente con gateway, validación y estado observable. Adaptador HTTP
local fijado a 54421 con guardas de sesión y recuperación de recibo. Composición
inyecta contenido en el slot compartido de la tarjeta existente; no dependencias
entre núcleos funcionales, nueva infraestructura ni paquetes.

Respaldo actual, restauración aislada, contratos SQL/rollback, destino y dry-run
antes de aplicar una migración CLI aditiva. Pruebas unitarias, HTTP sintético,
componentes, tipos/lint/arquitectura/OpenAPI y regresiones del detalle.
