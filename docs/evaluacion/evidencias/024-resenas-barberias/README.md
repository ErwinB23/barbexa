# 024 — Reseñas y valoraciones Web local

29/11/2026, America/Lima. R001–R005 técnicos completos; R006 manual pendiente.

## Implementación

Una reseña vigente por cuenta/barbería, editable por su autor. Así una persona no
incrementa su peso en el promedio con visitas repetidas. Solo se permite publicar
con reserva propia confirmada y atención completada. No se exige pago confirmado
ni se habilitan reseñas individuales de profesionales.

Tarjeta existente «Reseñas de clientes»: promedio y conteo reales, lista paginada
de 20, estrellas, comentario, fecha, carga/vacío/error y formulario propio. Cinco
radios nativos accesibles, comentario de 1–1000 caracteres, texto plano escapado,
edición y confirmación de persistencia. Autor reducido a «Cliente» y una inicial;
sin correos, teléfonos ni identificadores de cuentas/reservas en la proyección.
Acceso «Valorar esta barbería» desde cita propia atendida en Mis reservas.

Nuevo módulo `src/features/reviews/` con dominio/aplicación independientes,
gateway y adaptador HTTP; composición y slot compartido desacoplan la tarjeta.
Reutiliza Auth y PostgREST existentes, sin SDK, dependencias ni Edge Functions nuevas.
Feature habilitada solo en `local-team-authority`; Cloud conserva su tarjeta vacía.
Integraciones: `shop-detail.web.tsx`, `my-reservations.web.tsx`, composición Auth/runtime,
`reviews-composition.tsx` y `shop-reviews-context.tsx`. Contratos OpenAPI actualizados.

## Migración y seguridad

CLI 3.1.0, migración `20261130001146_shop_reviews.sql` (marca UTC), aplicada solo
al habitual 127.0.0.1:54422: 34 → 35 migraciones. Tablas privadas `shop_reviews`
y `shop_review_operations`, RLS/ACL sin acceso directo, FK y PK cuenta/barbería.
Tres RPC obtienen identidad del JWT y verifican cuenta confirmada, contexto de
barbería publicada/pausada y atención real. Escritura atómica con revisión esperada
e idempotencia; respuestas perdidas se recuperan por recibo. Una edición concurrente
conserva el borrador y exige revisar la versión publicada antes de otro envío.

Respaldo lógico/roles/configuración privados con hashes, restauración verificada,
ensayo SQL con rollback y dry-run local antes de aplicar. Todas las filas originales
de 51 tablas de negocio/configuración conservadas; 46 reservas originales.
Auth excluido de comparación exacta posterior por metadatos de login; notificaciones
se comparan conservando `read_at` si hubo interacción del responsable. No se
reescribieron datos originales. PostgreSQL temporal detenido, volumen conservado.

## Pruebas ejecutadas

- `node scripts/run-unit-tests.mjs`: **601/601**, núcleo 100% líneas y funciones,
  93,82% ramas globales, sin reducir umbrales.
- Transporte y componentes 024 incluidos; regresión focalizada de reservas,
  identidad visual, favoritos y reseñas: **38/38**. Incluye invitación solo tras
  atención completada, estrellas accesibles, vacío, promedio y escape HTML.
- Contratos `reviews.local.sql` y `pagination.local.sql` en restauración aislada:
  autorización, cuenta/barbería, comentarios/estrellas, duplicados, CAS, recibos,
  proyección segura, 21 reseñas en páginas 20+1 y ACL reales. Todo con rollback.
- `node tests/integration/reviews/reviews.local.mjs --execute=local-synthetic-024`:
  **6 grupos HTTP aprobados**, Auth real sintético, persistencia entre sesiones,
  dos autores/promedio, edición, identidad manipulada, recibo ajeno, anonimato,
  borrador y respuesta perdida después del commit real. Se retiraron únicamente
  dos reseñas y dos reservas de fixture generadas por el operador, con sus registros
  dependientes; las 46 reservas anteriores se conservaron.
- Tipos, lint, formato, arquitectura, OpenAPI y exportación Web: aprobados.

Crudos privados en `.artifacts/024-reviews/`. Integración aprobada:
`http/25ac569f-6ec7-461a-987d-e594bb313b0b/result.json`.
No publicar respaldos, configuraciones, credenciales ni sesiones.

## Aceptación manual

1. Con Web local, entrar como cliente con una cita atendida.
2. En Mis reservas, abrirla y pulsar «Valorar esta barbería», o abrir su presentación.
3. En la tarjeta Reseñas, elegir estrellas, escribir comentario y publicar.
4. Recargar: comprobar reseña, promedio/conteo y edición sin duplicar valoraciones.
5. Cambiar a una cuenta sin atención completada: puede leer opiniones, no publicar
   ni editar reseñas ajenas.

Sin Cloud, Android, OAuth, Resend, k6, Playwright, commits ni push.
