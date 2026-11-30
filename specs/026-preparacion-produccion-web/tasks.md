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
- [ ] P008 Versionar/publicar candidato autorizado; aplicar pendientes y desplegar Edge/configuración compatibles solo tras P007 (FR-001/003/005–008).
  - [x] Preparación local: selección exacta y propuesta de dos commits en [P008](P008.md) y [lista de archivos](publicacion-p008.json). Reutilizar validaciones P006 por igualdad de hashes; P007 aceptada.
  - [x] Commits/push autorizados y publicados:57bf08e/27386e9,334archivos. CI46482023651 success para27386e93c75a20fa270aaa001dc7a550f48732ce.
  - [x] Token temporal recibido; diez migraciones aplicadas Cloud36, integridad/RPC/RLS/buckets privados verificados; image-command desplegada con WASM real, Auth/CORS configurados conservando Google/Resend/local. Validación sintética y limpieza selectiva completadas;65tablas originales de datos idénticas. Ver [resultado Cloud](P008-CLOUD.md).
  - [x] Correctivo autorizado146ec3171bbb383b4787475af15d31ceeb9c0444 publicado,CI46501519047 success antes de despliegue image-command. JWT explícito existente/habilitado/vigente,7pruebas focalizadas y validación Cloud real:rechazos,limpieza concurrente/idempotente y conservación de referencia activa aprobados. Datos sintéticos retirados;67huellas originales sin cambios.
  - [x] Alternativa autorizada: Worker Free independiente, scheduled5min, Workers Secrets, sin rutas públicas, timeout/errores sanitizados; pruebas offline y empaquetado local. Supabase Cron/pg_net/Vault descartados, SQL operativo retirado;36migraciones intactas. Ver [operación](../../workers/barbexa-maintenance/README.md).
  - [ ] Autenticar cuenta Cloudflare mediante procedimiento único Worker/Pages, desplegar sin trigger hasta cargar Secrets y activar exactamente un cron. Observar ejecución real segura, CPU/tiempo e integridad antes de cerrar P008. No hay credencial Cloudflare disponible; no acredita despliegue ni programación real.
- [ ] P009 Publicar Pages Free o alternativa justificada, configurar dominio/HTTPS/rutas/caché y CD protegido, sin gastos adicionales (FR-006/008, SC-005).
- [ ] P010 Aceptación pública acotada y documentación final en ambos repositorios. Registrar límites EQ y objetivo de 1.000 VU; conservar resultados históricos (FR-009/010, SC-006).

[Hallazgos](research.md) · [Procedimiento](quickstart.md). Sin staging, commits, push ni cambios Cloud en esta fase.
