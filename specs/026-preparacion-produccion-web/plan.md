# Plan 026 — Producción Web

Fecha: 30/11/2026. [Especificación](spec.md). Rama real main.
P008 y P009 cerradas: backend compatible, Worker y Pages Free, dominio HTTPS,
CD protegido y caché acreditados. SHA d4f9a48 / CI 46525077941.
P010: aceptación M01–M16 del responsable, respaldo/restauración/ensayo y limpieza
autorizada completados; reapertura y controles originales verificados. P01 confirmada
como prueba. Cron único cinco minutos y ejecución real posterior satisfactorios.
Temporales revocados (HTTP 401), dos copias DPAPI retiradas y credenciales
operativas conservadas. Dashboard/observabilidad confirmados; cierre de P010/026 y publicación documental
autorizados. Verificar main, CI/CD y URL para los SHA finales. No informe final
ni nuevas funcionalidades en este bloque. [Resultado](../../docs/entrega/sprint3/CIERRE-P010.md).

## Contexto técnico

Expo58/React19/TypeScript, SPA con rutas asíncronas; Supabase Auth/Edge/PostgREST/PostgreSQL/Storage. Sin API Node ni backend adicional. Cloud PostgreSQL17.11, proyecto sa-east-1 saludable. Hosting prioritario Cloudflare Pages Free; Workers Static Assets solo ante limitación real. Dominio raíz barbexastyle.online, www redirigido al principal.

## Constitución y controles

Clean Architecture y contratos existentes se conservan; infraestructura/composición asume configuración de entorno, nunca el dominio. Web exclusivamente por decisión expresa del responsable. Buckets privados y servidor como autoridad. No reescribir migraciones ni historia; cambios Cloud requieren autorización separada. Sin gasto adicional. Gates revisados antes/después del diseño: compatibles; los resultados de ejecución se registran en P007–P010; los pendientes actuales son administrativos/documentales.

## Cambios mínimos propuestos

1. Centralizar validación de proyecto/origen en composición e infraestructura existentes. Añadir perfil Cloud exacto a image-transfer-adapter, favorites-http, reviews-http y location-http; mantener LOCAL. Probar hosts falsos, credenciales cruzadas y respuestas tardías. No generalizar puertos ni crear otro almacenamiento.
2. auth-composition habilita imágenes/favoritos/reseñas/ubicación en producción únicamente cuando backend/capacidades aprobados. registration-runtime-provider usa variables públicas de producción y flags explícitos para Google, atención, reprogramación, perfil/horario profesional; no heredar defaults de desarrollo. La revisión operativa se actualizará solo tras verificar despliegue compatible.
3. createImageService admite únicamente SUPABASE_URL del proyecto aprobado o los aliases locales existentes y flag explícito. Revisar empaquetado WASM/rutas/lecturas del runtime en el despliegue; conservar memoria256 MiB/CPU2s, validación real, autorización y límites de archivo.
4. Limpieza: reutilizar casos/cola/leases019 e image-command acreditada. Decisión autorizada30/11: sustituir Supabase Cron/pg_net/Vault por Worker Free independiente `barbexa-maintenance`, scheduled cada5min, sin rutas HTTP. Supabase no activa esos servicios. Workers Secrets guarda JWT existente compatible con gateway y secreto adicional; HTTPS fijo, timeout100s, sin redirecciones/reintentos, logs sanitizados. Mantener lote20/presupuesto45s/leases120s en Edge. Riesgo service_role y aceptación real en [operación](../../workers/barbexa-maintenance/README.md). SQL operativo retirado con guarda, sin modificar las36migraciones. No cerrar P008 antes de observar cron real seguro.
5. Actualizar Auth site URL/redirects y CORS solo al autorizar, conservando Resend/Google. No usar comodines de producción. Frontend estático con HTML revalidable, assets versionados y rutas SPA; no cachear respuestas privadas.

## Orden y recuperación

Cotejo → candidato local → pruebas dirigidas → versionado autorizado → respaldo y ensayo autorizados → dry-run explícito → migraciones pendientes → Edge compatible → configuración/capacidades → Pages → DNS/HTTPS → aceptación acotada → CD/documentación.

Usar --skip-vault en db push; no seed/include-all/include-roles por defecto. No ejecutar el SQL de Cron retirado. Worker y Pages tienen despliegues independientes; secretos Supabase nunca se entregan al frontend/build/CD. Restauración total exige ventana y reconciliar escrituras posteriores; no rollback destructivo automático. Detener publicación ante deriva, fallo de restauración, integridad o facturación no controlada.

## Verificación proporcionada

Unitarias de configuración/aislamiento; integración local afectada de imágenes y regresiones compartidas; tipos/lint/formato/checkers/OpenAPI/export del candidato completo. Reutilizar E2E EQ09 y QR; recorrido público acotado solo después de autorización, aceptación visual del responsable. Sin k6 nuevo ni monitor de una hora.

Plan Free confirmado por el responsable; conservar cuotas y no habilitar gasto adicional. [Hallazgos](research.md), [contratos](contracts/produccion.md), [recuperación](quickstart.md), [tareas](tasks.md).

## Candidato Git y agrupación propuesta

La selección preliminar de fase1 tenía320archivos y P006334; el inventario definitivo y exclusiones de P008 están en [publicacion-p008.json](publicacion-p008.json). Ninguno es staging ni autorización automática de publicación. Código/configuración coinciden con hashes P006; P007/P008 añaden documentación. Revisar diff y selección exacta antes de versionar.

- Implementación: `feat(web): completar funcionalidades y preparar backend de produccion`. Agrupar019–026 y ajustes Web dependientes, contratos, pruebas, migraciones, lockfile y licencias. La preparación productiva ya está implementada; no partir composición compartida para forzar commits artificiales.
- Documentación: `docs(sdd): consolidar especificaciones y preparacion de produccion`. SDD, informes sanitizados, P007/P008 y continuidad; README finales después del resultado real.
- Bloque futuro: publicación protegida/CD de P009 después de backend compatible y autorización. Sin modificar Actions en P008.

Mantener privados .artifacts, .env, DPAPI, backups, bundles descargados, snapshots Cloud, sesiones, logs de operación y datos personales. No eliminar logs históricos ya versionados ni evidencias originales. Los tokens de gestión nunca se publican.
