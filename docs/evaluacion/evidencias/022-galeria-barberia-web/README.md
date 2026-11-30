# 022 — Galería de barbería Web

29/11/2026. Implementación exclusivamente local, aceptación visual pendiente G008.

- Nueva pestaña **Galería** después de Pagos y reglas. Hasta 12 fotos, selección individual/múltiple, vista previa, progreso por etapa y archivo, fallos individuales y reintentos. Orden persistente por arrastre o botones; retirada confirmada.
- Entre Barberos disponibles y Reseñas de clientes: carrusel horizontal compacto, continuo, controles y desplazamiento táctil/nativo. Pausa por cursor/foco/interacción y botón; sin movimiento automático con preferencia reducida. Una foto estática; galería vacía sin tarjeta.
- Visor ampliado con `dialog.showModal`, imagen completa, fondo oscuro, transiciones de apertura/cierre, Escape, flechas, clic exterior y restitución del foco. La comprobación visual y con tecnologías de asistencia reales corresponde al responsable; las pruebas de componentes no la sustituyen.
- Reutiliza buckets privados, transporte, decodificador comercial, coordinador de subidas/recibos, leases y limpieza 019–021. No sustituye ni altera portada, foto personal o QR. Entrada estática PNG/JPEG/WebP hasta 5 MiB, 4.194.304 píxeles y lados 128–4096. WebP proporcional, sin ampliar ni recortar, hasta 1280×1280 y 1 MiB, calidad 80 y metadatos retirados. El ensayo a 1600 superó el tamaño previsto con ruido y se conserva; la variante final a 1280 aprobó.

## Persistencia y seguridad

Migración aditiva CLI3.1.0 `20261129215731_shop_gallery.sql`, ensayada en restauración PostgreSQL sin red antes de dry-run/aplicación a 127.0.0.1:54422. Total **32 migraciones locales**.

`private.shop_gallery` conserva la revisión; `private.shop_gallery_image` vincula entrada, activo, barbería, propósito y posición única diferible de 1 a 12. RLS/ACL bloquean acceso directo; los RPC solo permiten `service_role` y comprueban identidad/membresía vigente/contexto. El servidor valida el orden completo, los recibos, CAS, capacidad y publicación. La limpieza protege también las referencias de galería activas. La portada conserva su tabla y transformación independientes.

El contrato detectó una agregación que podía perder el orden solicitado; se añadió `WITH ORDINALITY` y orden explícito **antes de aplicar al habitual**. Seis transacciones focalizadas con rollback y los siete contratos aprobaron. Se conservan los diagnósticos anteriores.

Respaldo privado verificable `.artifacts/022-gallery/backup/`; tras las pruebas HTTP se comprobaron todas las filas originales de **46 tablas** y las **46 reservas**. Solo se añadieron fixtures/recibos/activos de esta prueba; la galería sintética terminó vacía, con archivos retirados sujetos a la cola existente. Auth registra los accesos sintéticos reales. Clon detenido y volumen conservado, nueve servicios habituales activos; laboratorio k6 intacto.

## Resultados

| Control | Resultado real |
|---|---|
| Runner cliente | 568 aprobadas; núcleo 100 % líneas/funciones, 93,60 % ramas |
| Deno de imágenes | 59 aprobadas, incluidas regresiones QR/personal/portada |
| Decodificación real | 23 aprobadas, con formatos inválidos y fotos verticales/horizontales |
| SQL aislado | 7 contratos; contexto, revocación, orden, capacidad, GC, CAS y recibos |
| HTTP/Auth/Storage | Dos fotos válidas conservadas ante fallo intermedio; respuesta perdida de agregado y orden recuperada; relectura/retirada/aislamiento aprobados; imágenes anteriores idénticas |
| Componentes/transporte | 13 aprobadas; ubicación, vacío/foto única, selección múltiple, controles de modal y movimiento reducido; sin navegador |
| Tipos, lint, arquitectura, formato y OpenAPI | Aprobados; 25 variantes de imagen documentadas |
| Exportación Web | Aprobada, incluida ruta `gallery`; compilación sin credenciales privadas |

Worker: base 11,81 MiB, pico observado 73,74 MiB, envolvente conservadora 116,62 MiB; CPU máxima 916 ms y pared máxima 1322 ms. Presupuestos 256 MiB/2 s sin aumentar. Crudos privados `.artifacts/022-gallery/`: `decoder-metrics.json`, `data-preserved.json`, `rehearsal-result.json`, registros de pruebas y `http/53483e27-f8b1-4bdb-958b-02d2e8c8b94f/result.json`.

Comandos reproducibles sin escrituras de negocio: `node scripts/run-unit-tests.mjs`, `node --test tests/presentation/gallery.test.mjs`, `npm run typecheck`, `npm run lint`, `npm run check:server`, `npm run architecture:check`, `npm run format:check`, `npm run docs:api:check`. Los operadores `.local.mjs` son exclusivos del habitual sintético y no se ejecutan automáticamente en CI.

## Aceptación manual G008

1. Web conectada al local habitual: propietario/administrador → Gestión de barbería → **Galería**.
2. Elegir varias fotos, incluidas horizontal y vertical; comprobar previsualización, estados individuales y persistencia al recargar. Un archivo inválido debe mostrar error sin perder los demás.
3. Reordenar por arrastre y por flechas; recargar. Retirar una foto mediante confirmación y comprobar que las otras y la portada se conservan.
4. Cliente → Explorar → presentación de la barbería publicada: comprobar galería entre profesionales y reseñas, pausa/controles/táctil y preferencia de movimiento reducido.
5. Abrir visor, recorrer con botones/flechas, cerrar con Escape, botón y clic exterior; comprobar foco, animaciones y adaptación. Con una foto debe ser estático; al retirar todas debe desaparecer la sección.

Sin Cloud, OAuth, Resend, k6, Android, Playwright, paquetes nuevos, commits ni push. Las evidencias anteriores se preservaron.
