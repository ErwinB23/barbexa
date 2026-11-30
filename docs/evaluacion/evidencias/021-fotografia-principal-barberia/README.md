# 021 — Fotografía principal de barbería Web

Implementada exclusivamente en el entorno habitual local el 29/11/2026. Aceptación visual del responsable pendiente. Sin Cloud, Android, Playwright, galerías, paquetes nuevos, commits ni push.

- Se reutilizan buckets privados `image-staging`/`image-assets`, transporte, decodificador, coordinación de recibos/idempotencia, leases y limpieza 019/020.
- Propósito `shop-cover` y vínculo privado `shop_main_image`, con FK de activo/barbería/propósito, revisión CAS y RLS/ACL. La foto pertenece al establecimiento; el autor no obtiene derechos permanentes sobre él.
- Comandos cerrados de preparación, guardado, recibo, configuración y lectura. Solo propietario/administrador vigente gestiona; el servidor revalida también al publicar. Lectura del cliente autenticado solo para barberías publicadas/pausadas. No acepta un propietario enviado por el cliente ni expone Storage directamente.
- El editor existente se reutiliza en Gestión de barbería. Catálogo/detalle usan el mismo activo y muestran una alternativa si no está disponible. Se liberan las URL de objetos y se separa el estado por sesión/barbería.
- Entrada estática PNG/JPEG/WebP: 5 MiB, lados de 128–4096, máximo 4.194.304 píxeles. Autoorientación, recorte central 16:9, sin ampliar, WebP calidad 80, hasta 1280×720 / 1 MiB, eliminación de metadatos. El QR conserva su procesamiento sin pérdida; la foto personal mantiene su transformación anterior.

## Migración e integridad

`20261129210801_shop_main_photo.sql`, generada por CLI 3.1.0, ensayada sobre restauración lógica aislada antes del dry-run y aplicación a 127.0.0.1:54422. Total: 31 migraciones locales. No se editaron migraciones anteriores ni se escribió en Cloud.

Respaldo privado verificable en `.artifacts/021-shop-photo/backup/`. Restauración comprobada por filas/hashes; seis contratos SQL con rollback aprobados. Tras HTTP, se verificó la presencia exacta de todas las filas originales de 45 tablas, incluidas imágenes y referencias. 46 reservas conservadas. Nuevos activos, recibos y trabajos de limpieza son exclusivamente de la prueba sintética 021; las sesiones reales sintéticas actualizan metadatos de Auth.

## Verificaciones ejecutadas

| Verificación | Resultado |
|---|---|
| Runner unitario cliente y suites seguras incluidas | 560 aprobadas; núcleo: 100 % líneas/funciones, 93,41 % ramas |
| Deno: contratos, ciclo, limpieza y regresión 019/020 | 55 aprobadas |
| Decoder real QR/personal/comercial | 16 aprobadas, incluidos formatos inválidos/animados/truncados |
| SQL aislado | 6 contratos: portada, personal, profesional, Web-safety, matriz de contexto y leases |
| HTTP/Auth/Storage habitual, solo establecimiento sintético | Guardar/recargar/leer cliente, sustituir/retirar, CAS, aislamiento, subida ajena y archivo inválido aprobados; QR/personal idénticos |
| Respuesta perdida después del commit | Recibo recuperado: una subida y un guardado; sin repetir PUT |
| Componentes SSR | 3 pruebas portada; contexto personal compartido conservado |
| OpenAPI | Validador y 4 pruebas aprobados,19 variantes de imagen |
| Tipos, lint, formato y límites arquitectónicos | Aprobados en cliente y servidor |

Worker nativo aislado: CPU máxima 583 ms, memoria base 11,81 MiB, pico observado 97,48 MiB y envolvente conservadora 104,66 MiB. Presupuestos: 256 MiB / 2 s sin aumentar; pared máxima 1.019 ms. Entradas sintéticas máximas/de ruido: salidas: 352.728 / 392.538 bytes. El primer intento con PNG intermedio terminó por OOM del **contenedor de 384 MiB**; se conserva separadamente. La versión final usa una pasada de decodificación/recorte/codificación y aprobó con el mismo presupuesto. No se confundió memoria del contenedor con la del worker.

Crudos nuevos: `.artifacts/021-shop-photo/` (privados e ignorados), particularmente `decoder-metrics.json`, `rehearsal-result.json`, `data-preserved.json`, `unit.log`, `server.log`, `decoder.log`, y `http/ef57ea5c-3699-463a-b9aa-0c0259c444db/result.json`.

Comandos sin mutación: `npm run typecheck`, `npm run lint`, `npm run check:server`, `npm run architecture:check`, `npm run format:check`, `node scripts/run-unit-tests.mjs`, `npm run docs:api:check`, `node --test tests/presentation/shop-photo.test.mjs`. Los operadores `.local.mjs` requieren autorización local explícita y un establecimiento sintético sin portada; no forman parte de CI automático.

## Aceptación manual pendiente C007

1. Iniciar Web con la configuración **local habitual**, entrar como propietario o administrador y abrir Gestión de barbería → Barbería → Fotografía principal, debajo de Identidad y contacto.
2. Elegir una foto, revisar el recorte horizontal y guardar. Recargar; comprobar que persiste.
3. Abrir Explorar como cliente, comprobar tarjeta y presentación del mismo establecimiento.
4. Sustituirla; comprobar actualización. Retirarla, confirmar y guardar: vuelve la alternativa. Cada barbería conserva su propia foto.
5. Comprobar que Mi cuenta/Perfil profesional y QR de Yape conservan sus imágenes. No se declara acreditada aceptación visual ni Android.

El clon PostgreSQL temporal quedó detenido con su volumen conservado. Los nueve servicios habituales permanecen activos. HEAD e índice sin cambios; no se realizaron commits ni push.
