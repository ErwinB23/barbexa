# Plan021

Reusar image-staging/image-assets, transporte/selector, decoder, ciclo de publicación,
leases, recibos y limpieza. Propósito cerrado shop-cover con barbershop_id obligatorio;
autor sigue actor_user_id/created_by para auditar la subida, pero el vínculo y la
autoridad pertenecen al establecimiento. Una tabla privada shop_main_image con
FK compuesta de asset/barbería/propósito, revisión y RLS sin acceso directo.

Autoridad operations vigente como configuración del establecimiento; staging exige
el mismo permiso. Contratos cerrados para get/prepare/save/read-shop-photo y recibo
por barbería/request. Lectura administration revalida autoridad; lectura catalog
exige identidad real y publicación published/paused. Sin URLs públicas ni userId.

Ampliar restricciones de propósito/dimensiones, staging y guardas de limpieza para
el nuevo vínculo. Migración aditiva generada CLI, respaldo/restauración y ensayo SQL
antes de aplicación54422. No editar las30 migraciones anteriores.

Cliente: reutilizar coordinación de guardado fotográfico parametrizando el propósito
cerrado donde sea seguro; editor/recurso por barbería, aislamiento al cambiar contexto.
Composición inyecta slots en gestión/catalogo/detalle sin imports entre features.
No duplicar una infraestructura completa. Pruebas unitarias/integración, no campañas.
# Ampliación de identidad visual

Reutilizar coordinador de fotos y adaptador comercial de una pasada. Nuevo modo
cuadrado sin recorte para logos, nueva referencia privada shop_profile_image con
FK de activo/barbería/propósito y revisión propia. Comandos cerrados de perfil y
misma Edge Function; buckets privados existentes. Ampliar solo restricciones de
propósito y guardas GC para el recurso nuevo, conservando permisos anteriores.
Respaldar/restaurar y ensayar contratos antes de migración CLI/dry-run local.
Composición agrupa dos editores; perfil contextual en el recuadro actual del detalle.

