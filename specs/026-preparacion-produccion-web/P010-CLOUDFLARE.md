# P010 — Cloudflare Free verificado para el cierre

30/11/2026. El responsable confirmó la revisión y configuración desde Dashboard.
Se distingue esa declaración de las lecturas HTTP independientes y del intento API
anterior (403 conservado, sin ampliar permisos). No se ejecutaron ataques ni k6.

| Área | Configuración declarada / comprobación |
| --- | --- |
| SSL/TLS | Universal SSL activo y certificado de respaldo emitido; Always Use HTTPS, TLS 1.3 y Automatic HTTPS Rewrites activos. Minimum TLS: 1.2 declarado, conexión forzada TLS 1.2 HTTP 200; rechazo de versiones inferiores no acreditado. |
| HSTS | Desactivado en Dashboard. Pages conserva cabecera max-age=31536000 observada; son capas distintas. No se alteró su configuración. |
| DDoS/WAF | Protección de red, SSL/TLS y HTTP activa según responsable; etiqueta «Cloudflare Managed Ruleset siempre activo». No se atribuye acceso a productos pagados ni se probaron ataques. |
| Otras protecciones | Browser Integrity Check, Email Address Obfuscation y Replace Insecure JavaScript Libraries activos según Dashboard. |
| Bots y reglas | Bot Fight Mode Off; Custom Security Rules 0/5 y Rate Limiting Rules 0/1. No se requieren reglas generales para cumplir una casilla; no protegen llamadas directas al dominio Supabase. |
| Transporte | HTTP/2 y HTTP/2 to Origin activos; HTTP/3 QUIC habilitado desde Dashboard. h2 negociado en evidencia previa; h3 anunciado, pero negociación efectiva no acreditada. IPv6 y WebSockets activos. |
| Compresión | Brotli/gzip verificados por bytes/hash; no son una campaña de rendimiento. |
| Optimizaciones | Rocket Loader, Speed Brain, Early Hints y 0-RTT Off. No activar opciones indiscriminadamente. |
| Caché | Standard; Cache Rules y Cache Response Rules: cero activas. Development Mode y Always Online Off. «Respect Existing Headers» pendiente de lectura directa; políticas efectivas HTML/callback/assets verificadas. |
| Observabilidad | Web Analytics y RUM operativos; métricas iniciales atribuidas al responsable, sin afirmar trazabilidad distribuida completa. |

Los límites de Minimum TLS y Browser Cache TTL quedan documentados como límites
de comprobación, aceptados para este cierre; no se inventa una lectura del panel.
No se necesitan nuevas configuraciones para cerrar 026. La validación TLS no se
desactivó: la inspección HTTPS local impide atribuir el emisor público desde esta estación.

[Observabilidad y métricas](../../docs/entrega/sprint3/OBSERVABILIDAD.md) ·
[Declaración del responsable](../../docs/evaluacion/evidencias/026-produccion-web/P010-observabilidad-responsable.json) ·
[HTTP final](../../docs/evaluacion/evidencias/026-produccion-web/P010-cierre-http.json) · [TLS 1.2](../../docs/evaluacion/evidencias/026-produccion-web/P010-tls12.json).

## Fuentes y evidencias

[HTTP/2](https://developers.cloudflare.com/speed/optimization/protocol/http2/),
[HTTP/3](https://developers.cloudflare.com/speed/optimization/protocol/http3/),
[compresión](https://developers.cloudflare.com/speed/optimization/content/compression/),
[DDoS](https://developers.cloudflare.com/ddos-protection/about/),
[WAF Free por defecto](https://developers.cloudflare.com/waf/get-started/),
[Bot Fight Mode](https://developers.cloudflare.com/bots/get-started/bot-fight-mode/),
[Rate Limiting Free](https://developers.cloudflare.com/waf/rate-limiting-rules/),
[mínimoTLS/Pages](https://developers.cloudflare.com/ssl/edge-certificates/additional-options/minimum-tls/).

Mediciones sanitizadas: [P010-protocolos.json](../../docs/evaluacion/evidencias/026-produccion-web/P010-protocolos.json)
y [P010-cloudflare-lectura.json](../../docs/evaluacion/evidencias/026-produccion-web/P010-cloudflare-lectura.json).
[Seguimiento HTTPS e intento HTTP3](../../docs/evaluacion/evidencias/026-produccion-web/P010-transporte-seguimiento.json).
EvidenciaHTTP/CDN ya acreditada: [P009](../../docs/evaluacion/evidencias/026-produccion-web/README.md).
