# Tareas 026 — orden y autorizaciones

## Fase 1: cotejo y planificación autorizados

- [x] P001 Verificar token, destino y lecturas remotas con columnas reales (FR-001/SC-001). API de solo lectura acreditada; el origen interno de la salida CLI [{}] no pudo reproducirse.
- [x] P002 Comparar migraciones, esquema, Edge, Auth, Storage y CORS; definir respaldo y recuperación (FR-003/005/006). Plan Free y cuotas confirmados por el responsable desde el Dashboard; acceso a organización continúa acotado.
- [x] P003 Preparar especificación, contratos, cambios mínimos, limpieza y estrategia Git (FR-002/004/007–010). No acredita implementación.

## Implementación local autorizada y verificada

- [x] P004 Configurar destinos y capacidades productivas explícitas en adaptadores/composición. Probar hosts inválidos, credenciales cruzadas y separación de sesiones; conservar LOCAL (FR-003/004/006, SC-003).
- [x] P005 Preparar ImageService, empaquetado WASM y mantenimiento autenticado con límites. Probar rechazo de usuarios, preservación de referencias, idempotencia y recuperación; no activar Cron en Cloud (FR-003/007, SC-004).
- [x] P006 Validar candidato completo: pruebas pertinentes, tipos, lint, formato, checkers, OpenAPI y exportación. Revisar diff, licencias, cobertura y selección de publicación (FR-008/009, SC-006).

## Operaciones posteriores: autorización explícita

- [x] P007 Plan Free/cuotas confirmados; respaldo lógico completo privado de 67 tablas, roles sin contraseñas, configuración DPAPI y Storage vacío; restauración PostgreSQL17.11.0.019 aislada y diez migraciones ensayadas. Datos originales, objetos, roles/membresías, 276 default ACL y permisos efectivos verificados. Dry-run explícito con --skip-vault exit0, Cloud26 sin cambios. Bloqueo inicial de conexión resuelto con CA Supabase y Session pooler verify-full. Ver [P007](P007.md); no acredita actualización real de Cloud (FR-005, SC-002).
- [x] P008 Versionar/publicar candidato autorizado; aplicar pendientes y desplegar Edge/configuración compatibles solo tras P007 (FR-001/003/005–008). Cerrada30/11 con ejecución real del Worker e integridad verificada; ver [cierre Cloud](P008-CLOUD.md).
  - [x] Preparación local: selección exacta y propuesta de dos commits en [P008](P008.md) y [lista de archivos](publicacion-p008.json). Reutilizar validaciones P006 por igualdad de hashes; P007 aceptada.
  - [x] Commits/push autorizados y publicados:57bf08e/27386e9,334archivos. CI46482023651 success para27386e93c75a20fa270aaa001dc7a550f48732ce.
  - [x] Token temporal recibido; diez migraciones aplicadas Cloud36, integridad/RPC/RLS/buckets privados verificados; image-command desplegada con WASM real, Auth/CORS configurados conservando Google/Resend/local. Validación sintética y limpieza selectiva completadas;65tablas originales de datos idénticas. Ver [resultado Cloud](P008-CLOUD.md).
  - [x] Correctivo autorizado146ec3171bbb383b4787475af15d31ceeb9c0444 publicado,CI46501519047 success antes de despliegue image-command. JWT explícito existente/habilitado/vigente,7pruebas focalizadas y validación Cloud real:rechazos,limpieza concurrente/idempotente y conservación de referencia activa aprobados. Datos sintéticos retirados;67huellas originales sin cambios.
  - [x] Alternativa autorizada: Worker Free independiente, scheduled5min, Workers Secrets, sin rutas públicas, timeout/errores sanitizados; pruebas offline y empaquetado local. Supabase Cron/pg_net/Vault descartados, SQL operativo retirado;36migraciones intactas. Ver [operación](../../workers/barbexa-maintenance/README.md).
  - [x] Credencial Cloudflare DPAPI reutilizada; despliegue inicial sin trigger, dos Workers Secrets y cron único5min. Primer intento falló antes de enviar HTTP por redirect:error no soportado; conservado y cron suspendido hasta correctivo42f72d7/CI46515856621 success. Versión d4bce008-69b6-4c59-8beb-3e791b6db6c9: evento real30/11/2026 16:40:05Lima outcomeok,completed0/failed0,CPU1ms/wall1151ms,0excepciones.12huellas antes/después intactas,36migraciones/8reservas;Cron/pg_net inactivos,Vault0. Sin rutas/workers.dev/previews/dominios públicos, sin activar plan de pago. P008 cerrada.
- [ ] P009 Publicar Pages Free o alternativa justificada, configurar dominio/HTTPS/rutas/caché y CD protegido, sin gastos adicionales (FR-006/008, SC-005).
  - [x] Autorización recibida; Pagesbarbexa/main creado, dominios asociados y entornoGitHub pages-production limitado amain. Buildpúblico local e inspección de32assets versionados aprobados; sin secretos ni cambios deproducto.
  - [x] TokenexclusivoPages separado y dosCNAME confirmados porresponsable;SecretsGitHubpages-production configurados/mainexclusivo. Sin ampliartokenadministrativo.
  - [x] Primerdespliegue7c48c6d/run46521979145:quality/build/CDsuccess;PagesIDf487c9e1-a7df-4a70-9b08-78e61d6e681b/SHAidéntico. Dominiosactivos/HTTPS/SPA200,Authno-store,JSimmutableHIT/304 yHTMLactualverificados.
  - [ ] Activar/verificar BulkRedirectscanónicos (Rules403):wwwtodavía200,_redirectsconhostnoefectivo. Regresión/correcciónpuntual,conservarintento;no cerrarP009antesde301conpath/querypreservados ySHAfinalCI/CDaprobado. Ver[P009](P009.md).
- [ ] P010 Aceptación pública acotada y documentación final en ambos repositorios. Registrar límites EQ y objetivo de 1.000 VU; conservar resultados históricos (FR-009/010, SC-006).

[Hallazgos](research.md) · [Procedimiento](quickstart.md). Sin staging, commits, push ni cambios Cloud en esta fase.
