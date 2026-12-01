# Observabilidad operativa — cierre 026

Evidencia inicial del **30/11/2026**, comunicada por el responsable tras revisar los
Dashboard. No se especificaron hora exacta, navegador, tamaño de muestra completo ni
ventana para todas las métricas. No se inventan esos datos ni causas de errores.
[Declaración estructurada](../../evaluacion/evidencias/026-produccion-web/P010-observabilidad-responsable.json).

## Frontend y tráfico

Cloudflare Web Analytics y RUM operativos: 23 visitas, 41 páginas, page load time
1.622 ms. LCP: 86 % bueno / 7 % mejorable / 7 % deficiente. INP: 100 % bueno.
CLS: 97 % bueno / 3 % mejorable. LCP P50/P75/P90/P99: 207/992/3.444/8.588 ms.

Oportunidades futuras, **sin implementar**: imagen
login-barbershop-1920x1080.generated.jpg, LCP 4.584 ms en cuatro observaciones;
favoritos, CLS 0,131 en una observación. Muestras pequeñas: no acreditan una causa
general ni sustituyen la aceptación funcional o la futura especificación responsive.

Cloudflare Analytics: 239 visitantes únicos, aproximadamente 1.730 solicitudes,
49,79 % cacheado y 102 MB servidos. Es otro conjunto de estadísticas, sin ventana
precisa informada: no es el número de cuentas registradas ni una prueba k6.

## Worker y backend

Workers Logs activo; Workers Traces desactivado. Cron único cada cinco minutos,
sin rutas públicas. Panel 24 h: 70 invocaciones, CPU reportada 1 ms y dos errores
históricos de causa no confirmada. Panel última hora: 24 eventos satisfactorios,
cero errores, 12 intervalos; eventos no equivalen necesariamente a invocaciones.
Cuota mostrada: 0,5 GB/día de observabilidad. Plan Free, sin cambiar retención,
muestreo ni facturación. [Evento real independiente](../../evaluacion/evidencias/026-produccion-web/P010-worker-reactivado.json).

Supabase Observability/Logs confirmados: CPU 1 %, RAM 26 %, disco 16 %, balance I/O
99 %, pico 17/120 conexiones y diez consultas lentas detectadas. API Gateway:
0,04 % errores; Database: 1,5 % errores; Auth: 0,70 % advertencias; Storage: 8,4 %
advertencias; Edge: 1.036 solicitudes. No se especificaron periodos comunes ni
denominadores: no combinar tasas ni asignarles causas. Últimos 60 minutos: 19
registros mostrados, cero advertencias 4xx y cero errores 5xx; no implica cero errores
históricos ni todos los logs del proyecto. image_cleanup periódico: HTTP 200.

Hay métricas y logs por servicio; **no trazabilidad distribuida completa** ni
correlación de extremo a extremo acreditada. Revisar consultas lentas/errores cuando
exista un caso concreto; no realizar otra auditoría o modificar el producto en este cierre.

## Disponibilidad externa

UptimeRobot Free: un monitor de 50, HTTP/HTTPS a https://barbexastyle.online cada
cinco minutos, alertas por correo y recepción de correo de prueba confirmadas por
el responsable. UP, 100 % inicial y cero incidentes en un periodo breve, sin duración
exacta informada. No se creó token API ni integración adicional. No comprueba Auth,
reservas, Storage o correo en cada sondeo, ni garantiza detectar cortes entre sondeos.
No acredita disponibilidad mensual, EQ-05 integral ni una hora de medición pública.

## Seguridad, caché y límites verificados

[Configuración Free declarada](../../../specs/026-preparacion-produccion-web/P010-CLOUDFLARE.md),
[HTTP/caché/HTTPS independiente](../../evaluacion/evidencias/026-produccion-web/P010-cierre-http.json)
y [TLS 1.2](../../evaluacion/evidencias/026-produccion-web/P010-tls12.json).
Browser Cache TTL «Respect Existing Headers» no se leyó directamente: los headers
efectivos sí respetan HTML no-cache, callback no-store y assets versionados immutable/HIT.
Minimum TLS 1.2 declarado; conexión forzada TLS 1.2 HTTP 200, sin acreditar rechazo
de versiones inferiores. HTTP/3 habilitado en Dashboard y anunciado, negociación
efectiva no acreditada desde esta red. Inspección TLS local limita atribuir emisor.

**HSTS:** Off en Dashboard no elimina la cabecera de Pages ya existente:
Strict-Transport-Security: max-age=31536000, observada en HTTP. No se cambia.
La zona Cloudflare protege el frontend; no las llamadas directas a Supabase.

Las dos cachés conservadas son Map/TTL del catálogo y CDN de assets públicos.
No se cachean sesiones, tokens, reservas o respuestas privadas. Respaldos y logs
identificables siguen fuera de Git. Temporales administrativos revocados y copias
retiradas; Pages CD y secretos operativos conservados. Auditoría de lectura ya no
es necesaria para 026: revocable por su titular; no se solicitó ampliar permisos
ni se ha revocado o borrado su copia en este cierre.
