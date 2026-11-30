# 023 — Favoritos Web local

29/11/2026. Implementación técnica terminada; aceptación visual del responsable pendiente.

Corazón a la izquierda de Reservar, actualización optimista compartida con Inicio,
dobles pulsaciones coalescidas, recuperación por recibo y descarte de respuestas
de sesiones anteriores. Sección inicialmente plegada entre recomendaciones y
movimientos, con vacío y enlace a Explorar; respeta movimiento reducido.
La tarjeta extraída `ShopCardWeb` es la misma en recomendaciones y favoritos,
incluyendo la fotografía contextual vigente; no se rediseñó el catálogo.

## Persistencia y seguridad

Migración CLI `20261129234402_shop_favorites.sql`, únicamente habitual 54422:
33 → 34 migraciones. Relación `public.shop_favorites` cuenta/barbería con PK y
FK, lectura propia por RLS, escritura directa revocada. Tres RPC autenticados
obtienen identidad de JWT; recibos privados permiten recuperar respuestas perdidas.
Solo se agrega una barbería publicada. Las pausadas previamente guardadas se
presentan como pausadas; las no visibles se ocultan conservando la relación.
Reutiliza Auth y PostgREST, sin otra Edge Function, SDK ni dependencias.
La composición habilita esta función exclusivamente en el entorno local autorizado;
Cloud conserva su comportamiento anterior. El acceso a la presentación ya está
protegido por el flujo de autenticación existente.

Respaldo lógico y roles privados con manifiesto SHA-256; restauración en PostgreSQL
aislado sin red. Ensayo SQL con rollback antes de dry-run y aplicación local.
Comparación posterior: filas originales conservadas en 49 tablas; 46 reservas.
Una notificación fue leída durante la sesión: se conservó su `read_at` nuevo,
comparando exactamente sus demás campos. Auth excluido de huellas posteriores
por metadatos de sesiones sintéticas; no se modificaron perfiles ni datos de negocio.
Clon temporal detenido; volumen conservado; habitual activo y k6 intacto.

## Verificaciones ejecutadas

- `node scripts/run-unit-tests.mjs`: 584/584; núcleo 100% líneas/funciones,
  93,69% ramas globales. Favoritos: 100% líneas/funciones, 94,74% ramas aplicación.
- `node --test tests/presentation/favorites.test.mjs tests/presentation/shop-identity.test.mjs`:
  7/7 tras añadir interacción de desplegar/plegar, estado vacío, corazón,
  reutilización de portada y regresión de presentación.
- Transporte: 3/3 incluidos en el runner; destino local, JWT, contrato sin identidad
  manipulable, respuestas inválidas, errores y cambios de cuenta.
- `tests/integration/favorites/favorites.local.sql`: contrato con rollback en restauración;
  autorización, visibilidad, duplicados, recibos, replay viejo, RLS y ACL.
- `node tests/integration/favorites/favorites.local.mjs --execute=local-synthetic-023`:
  seis grupos HTTP aprobados con Auth real sintético; concurrencia idempotente,
  persistencia en sesión nueva, aislamiento, escritura directa denegada, borrador,
  identidad manipulada, anonimato y respuesta perdida después de commit real.
  Solo se retiraron relaciones creadas por la prueba; recibos sintéticos conservados.
- Tipos, lint, formato, arquitectura, OpenAPI y exportación Web aprobados.
  SQL P0002 devuelve HTTP500/NOT_AVAILABLE en PostgREST para borrador; se documenta
  explícitamente y el cliente presenta el error de negocio, no un éxito ficticio.

Crudos privados: `.artifacts/023-favorites/` (respaldo, restauración, huellas,
logs y exportación). HTTP aprobado: `http/e060872a-6e26-4ed2-87e4-809da2d657d8/result.json`.
Se conservan también intentos anteriores del operador que detectaron la diferencia
de estado HTTP esperado; sus relaciones se retiraron mediante `finally`.
No publicar respaldos, configuraciones, credenciales ni sesiones.

## Comprobación manual pendiente

1. Con Web conectada al habitual, iniciar sesión y abrir una barbería publicada.
2. Pulsar el corazón junto a Reservar; comprobar relleno y separación en pantalla pequeña.
3. Volver a Inicio, desplegar «Tus barberías favoritas» y abrir la misma tarjeta.
4. Recargar y cerrar/abrir sesión: debe conservarse.
5. Retirarla con el corazón: debe desaparecer de Inicio; comprobar vacío y Explorar.
6. Cambiar de cuenta: los favoritos deben ser independientes.

Sin Cloud, OAuth, Resend, k6, Android, Playwright, commits ni push.
