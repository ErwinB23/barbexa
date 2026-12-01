# P009 — Evidencia del despliegue Web

**Estado vigente: limpieza y reapertura verificadas.** Se retiraron las seis cuentas y datos de prueba; cero registros de negocio y objetos al corte, 36 migraciones y dos buckets privados conservados. [Informe](../../../entrega/sprint3/CIERRE-P010.md).

[Consentimiento final](P010-consentimiento-limpieza.json) · [Limpieza](P010-limpieza-final.json) · [Estructura](P010-estructura-restaurada.json) · [Reapertura y cron](P010-reapertura.json) · [Conteos posteriores](P010-conteos-reapertura.json).

[Ejecución programada tras reactivar](P010-worker-reactivado.json) · [Revocación y retirada verificadas](P010-credenciales-retiradas.json).

La [verificación anterior HTTP 200](P010-revocacion-verificacion.json) se conserva como antecedente, superado por el rechazo HTTP 401 y retirada selectiva posteriores.

P010/026 tienen cierre autorizado: [observabilidad y Dashboard](../../../entrega/sprint3/OBSERVABILIDAD.md), [declaración estructurada](P010-observabilidad-responsable.json), [HTTP de cierre](P010-cierre-http.json) y [TLS 1.2](P010-tls12.json). CI/CD del commit documental se verifica al publicar. Los intentos detenidos y la ventana anteriores siguen conservados: no sobrescribir sus resultados.
Observaciones visuales anteriores pendientes:
[lista del responsable](../../../../specs/026-preparacion-produccion-web/P010-ACEPTACION.md),
[CSV de aceptación](P010-aceptacion.csv) y [declaración del responsable](P010-aceptacion-responsable.json),
[CloudflareFree yDashboard](../../../../specs/026-preparacion-produccion-web/P010-CLOUDFLARE.md),
[protocolos/compresión observados](P010-protocolos.json),
[seguimiento HTTPS/HTTP3](P010-transporte-seguimiento.json),
[inventario, respaldo y propuesta sanitizados](../../../../specs/026-preparacion-produccion-web/P010-LIMPIEZA.md).

[Recuentos y verificaciones agregadas](P010-inventario-resumen.json) ·
[Credenciales: revocar/conservar](../../../../specs/026-preparacion-produccion-web/P010-CREDENCIALES.md).

La preparación inicial se conserva en [CSV previo](P010-aceptacion-preparacion.csv).
Fecha de confirmación no equivale a fecha exacta de cada caso; navegadores,
resoluciones y métricas no especificados. Respaldo e inventario identificable fuera de Git.

**Verificado el 30/11/2026 a las17:24Lima.** URL: https://barbexastyle.online.

| Comprobación | Resultado observado |
| --- | --- |
| Versión | `d4f9a485c02f454aa002e36c2e218286d8f8e38a` en Git, CI/CD, Pages, HTML y manifiesto |
| CI/CD | [46525077941](https://github.com/ErwinB23/barbexa/actions/runs/46525077941): quality, build y deploy aprobados |
| Pages producción | `22b1882b-f407-4a1c-9229-5e287426312d` |
| DNS/HTTPS | Ambos dominios activos enPages; conexión HTTPS con validación normal |
| Canónico | HTTP/HTTPSwww ypages.dev →301 al dominio raíz; ruta/query conservadas |
| Rutas profundas | `/`, `/sign-in`, `/booking`, `/my-reservations`, `/account`, `/auth/callback`, `/auth/reset-password`:200 ySHAactual |
| HTML | `Cache-Control: no-cache`, `CF-Cache-Status: DYNAMIC`; SHA anterior ausente tras segundo despliegue |
| Auth | `Cache-Control: no-store`, `CF-Cache-Status: DYNAMIC` |
| JavaScript conhash | `public, max-age=31536000, immutable`; HIT y304;32bundles verificados contra hashes |
| Dos publicaciones | HTML/manifest pasaron de7c48c6d ad4f9a48;32assets sin cambios conservaron hashes y se reutilizan |
| SeguridadCD | Build sin secretos; token exclusivoPages solo enjobdeploy, entorno limitado amain; sinPR privilegiados |
| Backend | Sin modificacionesP009 aSupabase,36migraciones,Edge,Worker ni datos |

[JSON completo sanitizado](P009-resultado.json) · [CSV de cabeceras HTTP/CDN](P009-HTTP-CDN.csv)
· [Procedimiento y rollback](../../../../specs/026-preparacion-produccion-web/P009.md).

Estas comprobaciones son técnicas de HTTP/TLS/SPA/caché y trazabilidad. No ejecutan
sesiones, correos, reservas ni aceptación visual: eso corresponde aP010, a cargo
del responsable. No se repitieron campañas k6/Playwright/disponibilidad.

La estación Windows inspecciona HTTPS conAvast: el certificado observado localmente
tiene su emisor, por lo que no se atribuye aCloudflare ese certificado. ValidaciónTLS
normal y estadosactive de ambosdominios se registraron; no se desactivóTLS/antivirus.

La primera publicación7c48c6d fue correcta salvo redirecciones dehost en_redirects.
Su falloHTTP se conserva en evidencia privada y se corrigió conBulkRedirects del
Dashboard, sin ampliar permisos. No representa un fallo de datos ni del backend.
Rollback frontend documentado; no se ejecutó uno para simular una aprobación.
