# 026 — Hallazgos de fase 1

30/11/2026. Evidencias privadas en .artifacts/026-production/; no publicar snapshots, bundles ni credenciales. Solo consultas de lectura y OPTIONS; no login de usuarios, correo, carga, migración ni cambio Cloud.

## Acceso y salida vacía

Token DPAPI operativo. API de gestión /database/query/read-only devuelve PostgreSQL 17.11,26 migraciones y transaction_read_only=on. El endpoint general usado por CLI devuelve HTTP201 y audit_probe2718 mediante PowerShell. CLI3.1 falló en esta sesión con error de transporte en sus tres formatos; no se reprodujo el [{}] original. Por tanto no es falta de tablas/permisos SQL ni evidencia de BD vacía; la causa interna exacta de aquella salida queda sin reproducir. Se evita depender de la CLI para acreditar lecturas; no se instala ni modifica ninguna versión.

## Paridad comprobada

Cloud: app-barberia-arquitectura/vuoncrtkkkquvddunrxx/sa-east-1 ACTIVE_HEALTHY, distribución17.11.0.019. Local 36 migraciones frente a Cloud 26. Diez pendientes, ordenadas: image_assets_yape_qr, image_validation_lease_recovery, personal_profile_photo, professional_personal_photo_read, shop_main_photo, shop_gallery, shop_profile_image, shop_favorites, shop_reviews, shop_location.

| Objeto común                          | Coincide Cloud/local | Solo local |
| ------------------------------------- | -------------------: | ---------: |
| Tablas                                |                   26 |         16 |
| Columnas                              |                  201 |        112 |
| Funciones con cuerpo/firma/ACL/config |                  113 |         39 |
| Restricciones                         |                  177 |        102 |
| Índices                               |                   74 |         51 |
| Políticas public/private/storage      |                   16 |          2 |
| Triggers aplicación/Auth              |                   12 |          1 |

Sin cambios ni ausencias entre objetos comunes comparados. Cero tablas de negocio sin RLS, índices inválidos, constraints sin validar y reservas confirmadas superpuestas en Cloud. Extensiones btree_gist 1.7/pgcrypto 1.3 coinciden; Vault Cloud 0.3.2/local 0.3.1 es diferencia de plataforma, no prueba de incompatibilidad del negocio.

Historial: 24 SQL coinciden normalizados. 20261124193549 y 20261125010000 contienen solo notas descriptivas, no SQL recuperable. Sus 113 funciones y objetos efectivos del bloque publicado coinciden; no modificar historial para aparentar huellas completas. Preservar archivos fuente y hashes al respaldar.

Conteos Cloud agregados: 3 usuarios/3 perfiles/2 barberías/4 membresías/8 reservas/8 registros de atención/31 eventos/2 reportes Yape. No se exportaron filas personales ni tokens de usuarios. Datos locales distintos son normales; no sincronizarlos.

## Edge y configuración

Cuatro Edge activas y verify_jwt=true: ensure-profile v3, create-barbershop v3, barbershop-operation v7, reservation-command v4. image-command ausente. Bundles recuperados por GET y comparados mediante fuentes embebidas: operación 32/32 y reservas 27/27 coinciden; fundación 10/11 en cada bundle. Única diferencia: helper createFoundationActorVerifier añadido localmente para imágenes; no modifica los handlers fundacionales desplegados. Las dos entradas internas sin fuentes por bundle son metadatos de runtime, no módulos de aplicación sin cotejar.

CORS real de las cuatro: localhost:8081→204/origen exacto; dominio HTTPS aprobado→403/sin Allow-Origin. Google habilitado, credenciales configuradas; no se mostró su valor. Resend SMTP activo smtp.resend.com:587, no-reply@auth.barbexastyle.online, nombre App Barbería; confirmación de email requerida. No correo de prueba. Auth site_url sigue http://localhost:3000; redirects actuales callback en 8081, esquema histórico appbarberia y recuperación en 8081. Faltan destinos productivos, no reimplementar recovery.

Storage Cloud operativo,0 buckets/0 objetos. Límite general 50 MiB; transformación del proveedor desactivada. Mantener límites propios 5 MiB y procesamiento existente. Pool en modo transaction; tamaños no informados por API, no inventarlos. PostgreSQL max_connections=120/shared_buffers=1GB/work_mem=7MB/statement_timeout=2min; no equivalen a recursos garantizados de un plan.

Backups: listado 0/PITR false/WAL-G habilitado; no acredita backup restaurable ni ausencia de mecanismos internos. No se descargó/restauró BD. Plan y entitlements de organización devuelven 403 con token acotado. Add-ons seleccionados vacíos; no deducir Free del disco 2 GiB o de esos valores. Confirmación de plan/cuotas/límite de gasto queda pendiente del propietario sin ampliar permisos automáticamente.

pg_cron 1.6.4 y pg_net 0.20.4 disponibles, no instalados; Vault existente. Recomendación: scheduler interno tras aprobación, sin backend nuevo ni tarea dependiente del equipo local.

## Decisiones

Conservar proyecto/proveedores/caché; Pages Free prioritario, raíz y www como redirección. No trasladar fixtures. Preparar configuración de producción, no rediseño. No repetir k6/EQ05/E2E acreditados. Objetivo vigente 1.000 VU de lectura; no certificar producción por equivalencia de código.
