# 026 — Preparación y despliegue de BARBEXA Web

30/11/2026, Lima. P001–P009 completadas. P010: aceptación funcional pública
M01–M16 confirmada por el responsable, limpieza de las seis cuentas de prueba
autorizada y verificada, producción reabierta con controles originales. Se conservan
36 migraciones, estructura y dos buckets privados. Supabase Cron/pg_net/Vault
descartados; Worker Free programado operativo. Rama real: main.

No se añaden navegadores, resoluciones ni métricas a la declaración del responsable.
Las mejoras responsive/UX anteriores siguen aplazadas. El responsable confirmó
los estados de Dashboard y observabilidad y autorizó el cierre de P010/026 y su
publicación documental en ambos repositorios. Los límites técnicos observados
se conservan en el cierre; no se exige fingir nuevas mediciones. [Resultado y evidencias](../../docs/entrega/sprint3/CIERRE-P010.md).
Los dos tokens administrativos fueron rechazados con HTTP 401 y sus copias DPAPI
retiradas; Pages CD, auditoría y secretos operativos se conservan.
Los requisitos originales se conservan; la eliminación de datos de prueba fue una
excepción específica autorizada después de respaldo, restauración y ensayo.

## Alcance y escenarios

- US1/P1: el operador compara Cloud y candidato, preserva datos y prueba recuperación antes de migrar.
- US2/P1: una persona utiliza las funcionalidades Web existentes desde https://barbexastyle.online, con las mismas autorizaciones y reglas de negocio.
- US3/P2: el operador mantiene archivos sin referencias y publica versiones verificables sin depender del equipo de desarrollo.

## Requisitos

- FR-001 Conservar Supabase vuoncrtkkkquvddunrxx; comprobar destino explícito y rechazar cualquier otro proyecto.
- FR-002 Desplegar el candidato completo de 019–025, sin nuevas funcionalidades, rediseño, Android ni cambios de reglas de reservas/pagos.
- FR-003 Mantener identidad del servidor, membresía vigente, RLS/ACL, buckets privados, CAS, recibos, idempotencia y separación de sesiones.
- FR-004 Permitir los adaptadores existentes solo en destinos explícitos LOCAL o Cloud aprobado. Rechazar URL arbitraria, redirecciones y mezcla de credenciales/proyectos. Nunca quitar la guarda local para aceptar cualquier URL.
- FR-005 Conservar datos Cloud. No importar fixtures, cuentas, sesiones ni archivos locales automáticamente. Respaldar BD y objetos por separado; ensayar restauración y migraciones antes de intervenir.
- FR-006 Configurar producción HTTPS, callbacks/recovery exactos, CORS y capacidades verificadas; conservar Google, Resend, MapLibre/OpenFreeMap y caché existentes.
- FR-007 Ejecutar limpieza limitada y autenticada fuera del frontend; usuario normal no puede invocarla ni elegir rutas arbitrarias. Preservar objetos referenciados, leases, reintentos y tombstones.
  Implementación operativa aprobada: Worker Free scheduled cada5min, credenciales en Workers Secrets, sin rutas HTTP públicas; no activar Cron/pg_net/Vault en Supabase. Reintentos propios de cola019 conservados; el invocador no reintenta ni oculta fallos.
- FR-008 CI comprueba el candidato completo; CD posterior requiere controles de publicación y secretos solo de servidor. Nunca incluir credenciales de gestión en EXPO_PUBLIC_*.
- FR-009 Mantener repositorios independientes. Publicar código, migraciones, pruebas, licencias y evidencia sanitizada, nunca backups, tokens, sesiones ni datos Cloud.
- FR-010 Reutilizar k6 hasta 1.000 VU y mezcla 25/50/100. No ejecutar nueva carga ni afirmar rendimiento equivalente en Cloud. EQ-05 conserva su límite de una hora local; sin inventar aceptación docente.

## Aceptación

- SC-001 Inventario remoto con columnas reales, destino probado, 26 aplicadas y diez pendientes cotejadas; formato vacío no se acepta como evidencia.
- SC-002 Restauración autorizada íntegra y diez migraciones ensayadas: datos previos conservados, constraints/RLS/RPC válidos y objetos reconciliados. Acreditada en [P007](P007.md), conservando la restricción heredada de Realtime sin nuevas inconsistencias.
- SC-003 QR, fotografía única, identidad/portada/galería, favoritos, reseñas y ubicación funcionan en configuración productiva; regresiones de permisos y reservas aprobadas. Aceptación funcional M01–M16 declarada por el responsable; verificaciones técnicas previas conservadas. [Fuente y límites](P010-ACEPTACION.md); no acredita resolución de observaciones visuales previas.
- SC-004 Limpieza productiva rechaza usuario, preserva referencias, limita lote/tiempo y registra fallos recuperables; sin exposición de secretos. Acreditada por correctivo146ec31 y evento Worker real30/11/2026; integridad y evidencia en [P008-CLOUD](P008-CLOUD.md). No constituye medición prolongada de disponibilidad.
- SC-005 Exportación pública reproduce rutas directas/F5/Auth y dominio canónico; www redirige sin alterar parámetros de Auth. Entrega HTTP/SPA/recarga/callbacks y301conquery acreditados enP009; aceptación manual pública declarada enP010.
- SC-006 Commit, backend, build, CI y URL quedan relacionados; evidencia sintética y aceptación manual se distinguen. Trazabilidad técnica acreditada enP009 (d4f9a48/run46525077941); aceptación, limpieza y reapertura verificadas; configuración y observabilidad confirmadas por el responsable; cierre y publicación documental autorizados. CI/CD del commit de cierre identifica su propio SHA.

Antecedente de alcance: fase1 autorizó solo lecturas remotas y preparación documental;
P004–P009 recibieron posteriormente autorizaciones y se ejecutaron según sus evidencias.
En P010 se autorizó y ejecutó la limpieza exclusiva de todas las pruebas, seguida
de restauración de controles y reapertura. No autoriza borrar altas legítimas
posteriores ni repetir la limpieza global.
