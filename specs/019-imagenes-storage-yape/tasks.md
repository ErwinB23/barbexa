# Tasks: Imágenes reutilizables y QR Yape

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md),
[data-model.md](data-model.md), [contrato](contracts/image-api.md).
**Estado**: implementación local en curso. T002 aprobada con métricas nativas;
QR Web comprobado al guardar/recargar/segunda sesión/sustituir/retirar y en pago
del cliente. 28 migraciones locales; anteriores intactas. Aceptación global parcial:
Android y casos adicionales de fallos/GC pendientes. Véase
[implementación y evidencias](../../docs/evaluacion/evidencias/019-imagenes-storage-yape/implementacion-local.md).
**Organización**: historiasUS1–US4; tests solicitados expresamente, antes del código correspondiente.
**Prioridad vigente29/11/2026**: exclusivamente Web; aceptación manual del responsable,
quien confirma guardar/recargar/sustituir. Android deT003/T011/T016/T020/T021/T025/
T033/T038 aplazado, no bloqueante; no ejecutar recorridos visuales ni Playwright.
Los39 identificadores originales se conservan; los checks históricos no se usan
para inventar un porcentaje de esta nueva etapa. T030 y combinaciones avanzadas
deT029/T032 quedan diferidas, sin ampliar el sistema por casos teóricos.
Seguridad Web adicional aprobada: `web-safety.local.sql`, permisos de propietario/
profesional asignado y no asignado, revocación al publicar, GC contra lease activa/
QR vigente y retirada anterior a finalización. Intercalados SQL con rollback;
no se presentan como otra campaña HTTP concurrente. La carrera CAS HTTP anterior
sigue acreditada. Retirada/lectura cliente: comprobación manual final del responsable.
Las rutas previstas se reconcilian con los archivos efectivos en el bloque final;
una tarea abierta puede tener avance parcial, sin representar aceptación completa.

## Phase 1 — Preparación y compatibilidad

- [x] T001 Registrar revisión/aprobación del diseño y comprobar guard local, respaldo vigente e inventario de cambios previos en `specs/019-imagenes-storage-yape/plan.md` y `.artifacts/019-images/preflight.json`; no repetir auditoría general ni preparar otro respaldo redundante. FR-017, SC-005.
- [x] T002 Ensayar decoder fijado y recursos JS/WASM de `research.md` en `tests/integration/image-assets/decoder-compatibility.test.mjs`, sin datos reales; verificar licencia/integridad, Deno sin npm/remote, bundle, CPU≤2s/memoria≤256MiB, frames/límites y QR sintético legible; detener si falla antes de migraciones. FR-003/004/016, SC-003.
- [ ] T003 Verificar versiones SDK58 e instalar solo document-picker/file-system necesarios en `package.json`/`package-lock.json`; comprobar perfil Android local con `tests/integration/image-assets/native-local-environment.test.mjs` y adb reverse, sin retirar el guard Web-only de `src/composition/registration-environment.ts` ni modificar Cloud/Google. FR-018/019, SC-008.

## Phase 2 — Fundamentos bloqueantes

- [x] T004 [P] Escribir pruebas de contratos/política de imagen y estados sin DOM/HTTP en `tests/unit/image-assets/image-upload.test.ts`: 1..5.242.880 bytes, lados128..4.096, producto≤4.194.304, cancelación y respuesta tardía. FR-002/003/014/016.
- [x] T005 [P] Escribir pruebas de autoridad, claims/fences, idempotencia y publicación en `tests/server/image-assets/lifecycle.test.ts`; dobles de objetos, reloj y persistencia, incluyendo PNG sin pérdidas y fallos parciales. FR-001/003/004/006/010/011/012, SC-004.
- [x] T006 Crear tipos/puertos y casos base en `src/features/image-assets/domain/types.ts`, `src/features/image-assets/application/image-upload.ts`, `supabase/functions/_shared/image-assets/domain/types.ts` y `supabase/functions/_shared/image-assets/application/lifecycle.ts`; solo contratos propios, ningún framework/proveedor ni propósito futuro habilitado. FR-016/019.
- [x] T007 Añadir fixtures de fronteras en `tests/architecture/image-assets-boundaries.test.mjs`, preservando reglas de `scripts/check-architecture.mjs` y `scripts/check-server-architecture.mjs`; verificar conexión solo por composición/entry, sin exclusiones nuevas para ocultar imports. FR-016, SC-007.
- [x] T008 Definir contrato SQL/RLS completo y fixtures identificados en `tests/integration/image-assets/schema.local.sql` y `tests/fixtures/image-assets/`: cinco tablas, dos buckets privados, autoridad, CAS incluso solo-QR, ledger keep/remove, resolver histórico, leases y GC; fixtures propios, sin modificar datos anteriores. FR-001/003/005/006/007/010/011/012/013/017.
- [x] T009 Generar la nueva migración con la CLI instalada (`migration new image_assets_yape_qr`) en `supabase/migrations/`; registrar el nombre generado y escribir el SQL completo de T008, RLS/ACL, trigger compatible y wrappers completos antes de aplicarla; no inventar timestamp ni editar las26 anteriores. FR-005/006/007/010/011/012/013/017.
- [x] T010 Ensayar y validar esa migración con `tests/integration/image-assets/local-environment.mjs`; comprobar destino habitual54422, dry-run e integridad/respaldo antes de aplicar solo la migración nueva autorizada; guardar resultados en `.artifacts/019-images/schema/`. No volver a editar después un archivo ya aplicado. SC-002/004/005.

## Phase 3 — US1 Guardar y recuperar el QR (P1)

**Prueba independiente**: adminA guarda; otra sesión carga imagen/configuración reales.

- [ ] T011 [US1] Implementar adaptadores de selección/subida en `src/features/image-assets/infrastructure/image-transfer-adapter.ts`, `image-selection.web.ts` e `image-selection.native.ts` del mismo directorio: bytes, transporte Storage dedicado, host/prefijo fijados, redirects prohibidos y upsert=false. FR-002/003/013/018.
- [x] T012 [US1] Implementar `supabase/functions/_shared/image-assets/infrastructure/image-validation-adapter.ts` y `storage-object-adapter.ts` con recursos verificados bajo `infrastructure/vendor/`: decodificación completa, estático, límites, metadatos retirados y PNG sin pérdida/recorte/resizing. FR-003/004, SC-003.
- [x] T013 [US1] Implementar adaptadores de ciclo SQL y publicación Yape en `supabase/functions/_shared/image-assets/infrastructure/postgres-lifecycle-adapter.ts` y `supabase/functions/_shared/reservations/infrastructure/yape-image-adapter.ts`; usar RPCs deT009 y no duplicar configure ni sus reglas. FR-001/005/006/010/017.
- [x] T014 [US1] Conectar preparación/validación/guardado y recibos en `supabase/functions/_shared/image-assets/application/lifecycle.ts`, `supabase/functions/_shared/reservations/application/yape-image-settings.ts`, sus fábricas `composition.ts` y `supabase/functions/image-command/index.ts`; límites JSON16KiB, JWT, CORS, activación solo local y capability explícita; puertos inyectados sin imports entre features. FR-005/006/010/013/017.
- [ ] T015 [US1] Coordinar el editor en `src/features/reservations/application/yape-image-settings.ts` y `src/features/image-assets/presentation/use-image-upload.ts`: revisión/ledger, consulta por requestId, progreso/cancelación, previa distinta de guardado y borrador conservado. FR-005/010/014/015/017.
- [ ] T016 [US1] Integrar slots/puertos por `src/composition/yape-image-bridge.tsx`, `src/composition/payments-and-rules-panel.web.tsx` y `payments-and-rules-panel.tsx` del mismo directorio; adaptar `src/features/reservations/presentation/payments-rules-web.tsx` y formulario compartido existente sin rediseño ni imports de presentación ajena. FR-002/014/015/018.
- [ ] T017 [US1] Probar HTTP/Storage real en `tests/integration/image-assets/upload-persistence.test.mjs`: sesiónadminA/B, guardar/recargar/segunda sesión, MIME falsificado, archivo ausente, privilegio revocado y referencia solo tras validación; preservar las filas previas. FR-001/003/005/006/013, SC-001/002/003/005.

## Phase 4 — US2 Lectura autorizada y coherencia histórica (P1)

**Prueba independiente**: dueño de cita Yape ve QR solo con instrucciones guardadas idénticas.

- [x] T018 [US2] Escribir casos de coincidencia histórica, notas/espacios, pago pendiente/recibido, efectivo, cancelación y no-show en `tests/server/image-assets/payment-context.test.ts` y `tests/unit/image-assets/yape-reader.test.ts`; conservar btrim heredado al guardar y no normalizar al comparar. FR-007/008/009, SC-005.
- [x] T019 [US2] Implementar lectura contextual y entrega PNG/no-store/nosniff en `supabase/functions/_shared/reservations/application/yape-image-read.ts` y `supabase/functions/_shared/image-assets/presentation/image-handler.ts`; usar resolver SQL deT009, sin SELECT Storage para usuario, signed URL o ruta arbitraria. FR-007/008/013.
- [ ] T020 [US2] Implementar lector de bytes y ciclo temporal Web/Android en `src/features/image-assets/infrastructure/image-read-adapter.ts` y `src/features/image-assets/presentation/yape-qr-reader.tsx`; descartar respuestas antiguas y borrar/revocar previas al salir/cambiar contexto. FR-013/014/018.
- [ ] T021 [US2] Conectar lector desde composición a `src/features/reservations/presentation/client-yape-payment.web.tsx` y al control compartido `care-control.tsx` del mismo directorio, sin cambiar CareView, código de tres dígitos, importe, receive/refund ni el motor de reserva; mensajes de QR ausente/diferente honestos. FR-007/008/009/015/017.
- [ ] T022 [US2] Probar `tests/integration/image-assets/payment-qr-read.test.mjs` con reserva anterior compatible y no compatible, dueño/otrocliente, barbero asignado/no asignado y adminA/barberoB; comprobar bytes/contexto y no alteración de snapshots/pagos. FR-007/008/009, SC-002/005.
- [ ] T023 [US2] Ejecutar matriz de acceso directo en `tests/integration/image-assets/storage-security.test.mjs`: sinJWT, JWT ajeno, lectura/listado/signedURL/upsert/update/delete y path/intent cruzados; conservar accesos comerciales legítimos. FR-001/006/013, SC-002.

## Phase 5 — US3 Sustitución, retirada y fallos (P1)

**Prueba independiente**: fallos/reintentos/carreras conservan el único vínculo ganador.

- [x] T024 [US3] Añadir casos de revisión solo-QR, ledger sin upload, replay de keep/remove y contexto cambiado en `tests/server/image-assets/replacement.test.ts` y `tests/unit/image-assets/recovery.test.ts`; cada cambio real avanza revisión, replay/no-op no. FR-010/011, SC-004.
- [ ] T025 [US3] Implementar reemplazar/retirar/confirmación compacta y recuperación en `src/features/image-assets/presentation/image-editor.tsx` y sus adaptadores de presentación Web/Android; guardar sin QR requiere elección explícita cuando cambia el contexto. FR-011/014/015/018.
- [x] T026 [US3] Completar casos de reemplazo/retiro/reconciliación usando los RPC ya definidos en `supabase/functions/_shared/image-assets/application/lifecycle.ts` y `supabase/functions/_shared/reservations/application/yape-image-settings.ts`; mantener anterior hasta commit y nunca compensar borrando el vigente. FR-005/010/011, SC-004.
- [x] T027 [US3] Implementar procesamiento de cola, fences y tombstones en `supabase/functions/_shared/image-assets/application/image-cleanup.ts`; clave por intento registrada antes dePUT, grace5/10min, lotes20, backoff1/5/15/60min, intervención tras5fallos y reborrado de subidas tardías cada 60 min. FR-010/011/012.
- [ ] T028 [US3] Probar concurrencia real y leases en `tests/integration/image-assets/concurrency.test.mjs`: dos administradores con misma revisión, validador vencido/reclaim, GC contra finalize y retirada contra reemplazo, con único commit válido. FR-006/010/011/012, SC-004.
- [ ] T029 [US3] Inyectar fallos PUT/GET/DELETE y commit SQL en `tests/integration/image-assets/partial-failures.test.mjs`; comprobar referencias, cola, reaparición tardía tras404, digest de objetos activos y datos previos; limpiar solo recursos nuevos del manifiesto019. FR-005/010/011/012, SC-004/005/006.

## Phase 6 — US4 Reutilización, mantenimiento y plataformas (P2)

**Prueba independiente**: mismos casos con adaptadores sustituidos y limpieza autónoma local.

- [ ] T030 [US4] Demostrar sustitución real↔memoria con el mismo puerto y casos en `tests/unit/image-assets/adapter-substitution.test.ts` y `tests/server/image-assets/adapter-substitution.test.ts`; sin HTTP/Supabase/PostgreSQL/DOM, registrar resultados comparables y cero cambio del caso de uso. FR-016, SC-007.
- [x] T031 [US4] Crear operador `scripts/run-image-maintenance-local.mjs` y handler de mantenimiento en `supabase/functions/_shared/image-assets/presentation/maintenance-handler.ts`; destino127.0.0.1:54421/proyecto fijo, secreto privado server-side, --once/--watch cada5min, sin API Node, Cloud ni cron externo. FR-012/013.
- [ ] T032 [US4] Probar operador/limpieza con reloj controlado y luego integración local acotada en `tests/integration/image-assets/maintenance.test.mjs`; denegar JWT usuario, doble ejecutor, destinoCloud y borrado ajeno; demostrar dos ciclos exitosos tras vencimiento y seguimiento de tombstones. FR-012/013, SC-006.
- [ ] T033 [US4] Verificar selectors, permisos del selector del sistema, bytes/caché y cancelación Android y navegador en `tests/presentation/image-assets/platform-selection.test.mjs`; incorporar fixtures de QR legible antes/después, no solo PNG decodificable. FR-004/014/018, SC-003/008.

## Phase 7 — Regresiones y cierre

- [x] T034 Documentar API de imágenes en `scripts/build-openapi.mjs` y regenerar `docs/api/openapi.json`; comprobar `tests/integration/booking/openapi.test.mjs` y Swagger con operaciones interactivas aún deshabilitadas, sin tocar GitHub Actions. FR-017.
- [x] T035 Integrar el módulo en `supabase/functions/deno.json` y runners `scripts/run-unit-tests.mjs`, `scripts/run-client-checks.mjs`, `scripts/report-server-coverage.mjs` según su inventario; ejecutar tipos/lint/formato/checkers y cobertura con umbrales intactos, más pruebas nuevas y regresiones dirigidas de `tests/integration/booking/yape-report.test.mjs`/`tests/presentation/booking/client-yape-payment.test.mjs`. FR-009/016/017, SC-005/007.
- [x] T036 Consolidar matriz nueva EQ02/EQ08, imports y sustitución de adaptadores en `docs/evaluacion/evidencias/019-imagenes-storage-yape/calidad.md`, con versión/diff/entorno/comandos; enlazar antecedentes sin editar evidencias Sprint2 ni declarar reseñas/mapas/fotos completados. FR-016/019, SC-002/007.
- [x] T037 Ejecutar aceptación Web nueva y dirigida guardar/recargar/segunda sesión/sustituir/retirar/pago y accesibilidad de estados; registrar en `docs/evaluacion/evidencias/019-imagenes-storage-yape/web.md`, sin repetir Playwright EQ09 ni campañas previas. FR-014/015/018, SC-001/008.
- [ ] T038 Ejecutar el mismo recorrido Android real y documentar `docs/evaluacion/evidencias/019-imagenes-storage-yape/android.md`; si falta dispositivo/perfil/aceptación, mantener019 parcial y esta tarea abierta. FR-018, SC-008.
- [x] T039 Revisar diff, integridad y recursos propios; actualizar únicamente estado vigente de `docs/CODEX-HANDOFF.md`, `ESTADO-DESARROLLO.md` y dependencia QR de `specs/017-aviso-pago-yape/tasks.md` tras evidencia, sin commits/push ni falso cierre de otros módulos. FR-017/019, SC-005/008.

## Dependencias y estrategia

T001→T002/T003; T004/T005→T006→T007/T008→T009→T010. No migrar si falla
decoder, perfil local o revisión del diseño. El SQL completo precede a su aplicación;
ninguna tarea posterior modifica retroactivamente la migración aplicada.

US1(T011–T017) depende de fundamentos. US2(T018–T023) puede preparar pruebas/lector
en paralelo con US1, pero necesita un QR publicado para integración. US3(T024–T029)
completa la gestión segura sobre US1. US4(T030–T033) prueba la capacidad y mantenimiento;
T031 no depende de abrir la UI. T034–T039 cierran regresión/evidencia/plataformas.

MVP técnico: fundamentos+US1, aún sin declarar QR cliente completo. La primera
funcionalidad aceptable requiere US1+US2+US3, reconciliación deUS4 y gates finales.
No posponer seguridad/limpieza como pulido opcional.

Paralelismo seguro: T004/T005 en archivos diferentes; después deT010, T011/T012;
tras contratos, T018/T020 frente aT024. Nunca editar en paralelo las mismas
composiciones/migración, ni ejecutar mutaciones locales concurrentes fuera de las
carreras controladas. Los marcadores[P] describen posibilidad, no autorización de operaciones.

## Cobertura de requisitos

| Requisito | Tareas principales                           |
| --------- | -------------------------------------------- |
| FR-001    | T005,T008,T013,T017,T023                     |
| FR-002    | T004,T011,T016                               |
| FR-003    | T002,T004,T008,T012,T017                     |
| FR-004    | T002,T005,T012,T033                          |
| FR-005    | T008–T010,T013–T015,T017,T026,T029           |
| FR-006    | T005,T008–T010,T014,T017,T023,T028           |
| FR-007    | T008–T010,T018–T022                          |
| FR-008    | T018–T022                                    |
| FR-009    | T018,T021,T022,T035                          |
| FR-010    | T005,T008–T010,T014,T015,T024,T026–T029      |
| FR-011    | T005,T008–T010,T024–T029                     |
| FR-012    | T005,T008–T010,T027–T029,T031,T032           |
| FR-013    | T008–T014,T017,T019,T020,T023,T031,T032      |
| FR-014    | T004,T015,T016,T020,T025,T033,T037           |
| FR-015    | T015,T016,T021,T025,T037                     |
| FR-016    | T002,T004–T007,T030,T035,T036                |
| FR-017    | T001,T008–T010,T013–T016,T021,T034,T035,T039 |
| FR-018    | T003,T011,T016,T020,T025,T033,T037,T038      |
| FR-019    | T003,T006,T036,T039                          |

39 tareas; US1=7, US2=6, US3=6, US4=4; preparación/fundamentos=10 y cierre=6.
Los marcadores se basan en los resultados ejecutados, no solo en código existente.
Ningún avance Web cierra la aceptación Android ni acredita fotografías/mapas/reseñas.

## Avance verificado al 29/11/2026

- T002: gate de componente y adaptador real; base11,53MiB, máximo observado145,21MiB,
  máximoCPU1.022ms en la confirmación final, límites256MiB/2s intactos. JPEG con
  adjunto rechazado por regresión; la pared2,08s se informa separada de CPU.
- T003/T011/T016/T020/T021/T025/T033: dependencias SDK instaladas, transporte y
  composición Web operativos. Selector nativo preparado; perfil/lector/editor y
  ejecución Android pendientes. No retirar el guard Web-only por conveniencia.
- T004–T007: núcleo y contratos, cancelación/respuestas tardías, fallos de las cinco
  etapas y checkers. Los fixtures de fronteras se añadieron a
  `tests/architecture/fixtures/cases.mjs`, heredados por el checker servidor.
- T008–T010: migraciones CLI `20261129054423_image_assets_yape_qr` y corrección
  aditiva `20261129062703_image_validation_lease_recovery`, ensayadas/restauradas
  antes de aplicar. Nunca editar la primera ya aplicada para corregir la segunda.
- T012–T014/T019/T026: procesamiento, publicación y lectura viven en el módulo
  image-assets, conectados por composition/entry sin imports entre features.
  `postgres-lifecycle-adapter.ts` delega en care_command; no fue necesario crear
  un segundo adaptador de reservas que duplicara la misma operación SQL.
- T015: Web conserva request/revisión en incertidumbre y permite replay. Consulta
  el recibo tras una respuesta incierta; committed recupera sin escribir otra vez,
  rejected/expired/cancelled permite un guardado nuevo explícito. Casos E2E reales
  de respuesta perdida y subida ausente aprobados. Persisten casos de cancelación
  durante transferencia y el recorrido Android.
- T017/T022/T023/T028: guardar/leer/sustituir/retirar/replay, dos tenants,
  bytes inválidos, accesos Storage directos, CAS409/200 y revocación acreditados.
  Faltan pruebas HTTP específicas de intención inexistente/revocada durante
  validación, matriz de barberos no asignados y cruce GC/finalize/retirada.
- T018/T024: reglas residentes en PostgreSQL verificadas en
  `tests/integration/image-assets/context-matrix.local.sql` mediante el operador
  `.local.mjs` homónimo, en vez de simular SQL en los archivosTS previstos.
  30 aserciones con rollback: btrim al guardar, igualdad exacta, notas/espacios,
  todos los estados de atención/pago, efectivo/cancelación, revisión de keep/remove,
  no-op/replay y recuperación de recibos. Complementan lifecycle.local.sql,
  `tests/unit/image-assets/yape-settings.test.ts` y los E2E de contexto/solo-QR.
- T029: fallos de puertos y lease vencida cubiertos; respuesta perdida tras commit
  y subida ausente probadas por Web con Auth/HTTP reales. Reaparición física tras
  DELETE404 y reborrado reales en `tombstone.local.mjs`, con reloj controlado solo
  del fixture nuevo. Falta ampliar las demás inyecciones y cruces concurrentes.
- T027/T031: operador real `scripts/image-cleanup-local.mjs --once|--watch`,
  mantenimiento protegido en composition del módulo, no otro servidor Node.
  Su inicio continuo es una acción operativa, no un cron ya instalado.
- T030/T032: dobles de memoria y API real verificados por separado; dos ejecutores
  y dos ciclos aprobados, además de tombstone/reborrado con llegada física simulada
  por una subida privilegiada de prueba, sin simular éxito de DELETE. Falta
  sustitución en el mismo escenario parametrizado y la matriz completa del operador.
- T034/T035: OpenAPI actualizado (ruta019 solo local), Swagger inactivo,
  runners/checkers y umbrales originales conservados. Crudos de pruebas en
  `.artifacts/019-images/`; evidencia sanitizada en la carpeta019 de evaluación.
- T037: Web guardar/recargar/segunda sesión/sustituir/retirar/pago del cliente,
  retención y cancelación de borrador, conflicto textual con elección explícita.
- T038: sin dispositivo/adb disponible; no ejecutado ni aceptado.

Las historias US1–US4 siguen parcialmente abiertas por estos casos concretos;
el QR Web puede comprobarse manualmente sin repetir las campañas del Sprint2.
