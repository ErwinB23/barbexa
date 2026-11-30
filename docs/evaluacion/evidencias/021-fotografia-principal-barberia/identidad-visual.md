# 021 — Ampliación de identidad visual

29/11/2026. Implementación exclusivamente Web local; aceptación visual C013 pendiente.

La tarjeta **Identidad visual**, dentro de Barbería, contiene portada y perfil en
columnas adaptables, con controles, previsualizaciones e indicadores independientes.
La portada conserva sus comandos, activo y transformación 16:9. El perfil ocupa
solo el lugar de las tijeras en la cabecera del establecimiento y conserva su nombre
y las dimensiones del recuadro; si falta o falla, reaparece el icono anterior.

## Implementación y seguridad

- Nuevo propósito `shop-profile` y referencia `private.shop_profile_image` por
  barbería, con revisión y FK de activo/barbería/propósito. No es una foto de usuario.
- Reutiliza buckets privados, coordinador de guardado, transporte, decodificador,
  recibos/idempotencia, leases y cola de limpieza. Sin paquetes ni buckets nuevos.
- Solo propietario/administrador con autoridad vigente gestiona; también se
  revalida al publicar. Cliente autenticado lee en contexto comercial visible.
  Sin identidad de propietario enviada por el cliente ni accesos directos a Storage.
- Entrada PNG/JPEG/WebP estático real: hasta 5 MiB / 4.194.304 píxeles / lados 128–4096.
  Perfil hasta 512×512: orientación, ajuste proporcional sin ampliar, margen
  transparente centrado, metadatos retirados y WebP sin pérdida hasta 1 MiB. Sin
  recortar logos. La conservación exacta de píxeles se verificó en imágenes que no
  necesitan reducción; las grandes se reducen proporcionalmente.

Migración CLI 3.1.0 `20261129225735_shop_profile_image.sql`, aplicada solo a
127.0.0.1:54422 después de respaldo privado, restauración íntegra sin red, ocho
contratos SQL con rollback, verificación previa de datos y dry-run. Total: 33
migraciones locales. No se modificaron migraciones anteriores ni permisos de
gestión/lectura de QR, foto personal, portada o galería. Se amplían los propósitos
admitidos y las guardas de limpieza para proteger la nueva referencia.

## Verificación real

| Verificación | Resultado |
|---|---|
| Runner cliente y suites seguras incluidas | 569 aprobadas; núcleo 100 % líneas/funciones, 93,60 % ramas |
| Deno: ciclo, contratos, limpieza y regresiones | 62 aprobadas |
| Decodificadores reales | 30 aprobadas; logo/padding transparente/píxeles, límites y formatos inválidos |
| Componentes/transporte | 16 aprobadas; dos editores, cuatro estados del encabezado, alternativa tras error y regresiones |
| SQL en restauración | 8 contratos con rollback; propietario/admin secundario, revocación, tenant, CAS, recibos, GC y cuatro estados |
| HTTP/Auth/Storage habitual | Guardar/recargar/sustituir/retirar perfil y portada independientemente, archivo inválido conserva perfil, recuperación de respuesta perdida con un PUT/save |
| Originales | Todas las filas anteriores de 48 tablas conservadas; 46 reservas; QR/personal/portada/galería anteriores idénticos |
| Contratos/controles | OpenAPI válido y 4 pruebas, 30 variantes de imagen; tipos/lint/formato/arquitectura aprobados |

El recorrido HTTP utilizó una **nueva barbería sintética** y la dejó vacía de imágenes
y en borrador; no alteró establecimientos anteriores. El primer preparador intentó
publicarla sin completar campos obligatorios ya existentes: se corrigió exclusivamente
el fixture y se conservan los intentos. Las reglas del producto no se relajaron.

Evidencias privadas e ignoradas: `.artifacts/021-visual-identity/`, particularmente
`backup/`, `rehearsal-result.json`, `data-preserved.json`, `decoder-metrics.json`,
`unit.log`, `server.log`, `decoder.log`, `components.log` y
`http/ee606c83-5dec-4a92-ace3-50be4aa45291/result.json`.

Comandos reproducibles sin escrituras de negocio: `node scripts/run-unit-tests.mjs`,
`node --test tests/presentation/shop-identity.test.mjs`, `npm run typecheck`,
`npm run lint`, `npm run check:server`, `npm run architecture:check`,
`npm run format:check`, `npm run docs:api:check`. Los operadores `.local.mjs`
requieren autorización explícita y no forman parte de las pruebas automáticas generales.

## Aceptación visual C013

1. Web conectada al habitual → Administrar barbería → Barbería → **Identidad visual**.
2. Seleccionar logo y portada, revisar ambas vistas previas y guardar cada una.
   Recargar y verificar su persistencia; sustituir una y comprobar que la otra sigue igual.
3. Cliente → presentación: portada en cabecera, logo completo donde estaban las
   tijeras y nombre conservado. Revisar también Explorar y la galería.
4. Retirar cada imagen de forma independiente y guardar: comprobar ambas,
   solo portada, solo perfil y ninguna; la alternativa y las tijeras deben reaparecer.
5. Revisar distribución en pantalla estrecha y que Mi cuenta, perfil profesional
   y QR sigan iguales. No se ejecutó Playwright ni aceptación visual por el agente.

Sin Cloud, OAuth, Resend, k6, Android, reset, eliminación de volúmenes, commits ni push.

Worker aislado: CPU máxima398ms; memoria base11,81MiB, pico observado77,70MiB, envolvente conservadora102,95MiB. Límites256MiB/2s conservados; pared máxima825ms. Exportación Web aprobada. Clon temporal detenido, volumen conservado y servicios habituales activos.
