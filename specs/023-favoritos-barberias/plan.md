# Plan 023

Relación pública con RLS de lectura propia y escrituras solo mediante RPC
autenticado que obtiene auth.uid(). FK cuenta/barbería y PK compuesta. Recibos
privados por cuenta/request para recuperar respuestas perdidas sin otra mutación.
Funciones con search_path vacío, permisos mínimos y comprobaciones de sesión real.
Listar obtiene información comercial vigente por join, sin copiarla en favoritos.

Núcleo de favoritos con gateway propio, estado observable y bloqueo por recurso,
intención absoluta guardar/retirar y recuperación por requestId. Adaptador PostgREST
local con token y guardas de identidad/generación. Reutilizar Auth y composición.
Slots compartidos desacoplan corazón/sección del módulo reservas; composición
inyecta la misma tarjeta de catálogo para favoritos. Sin dependencias nuevas.

Respaldo lógico actual, restauración sin red y contratos SQL con rollback antes
de migración CLI/dry-run local. Pruebas unitarias, HTTP real sintético, componentes,
OpenAPI y checkers pertinentes. Aceptación visual exclusivamente del responsable.
