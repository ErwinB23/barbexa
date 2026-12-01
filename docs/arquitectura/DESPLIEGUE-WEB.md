# BARBEXA Web — vistas C4 y despliegue de producción

30/11/2026. Implementación publicada en https://barbexastyle.online, SHA
`d4f9a485c02f454aa002e36c2e218286d8f8e38a`; [CI/build/CD](https://github.com/ErwinB23/barbexa/actions/runs/46525077941).
P008/P009 acreditadas; aceptación funcional pública M01–M16 confirmada por el
responsable el30/11. Limpieza de pruebas y reapertura verificadas; [resultado P010](../entrega/sprint3/CIERRE-P010.md). Configuración de Dashboard y observabilidad confirmadas por el responsable; cierre de 026 autorizado y publicación documental en curso. Las observaciones responsive/UX anteriores siguen aplazadas, no resueltas. No se especificaron navegadores,
resoluciones ni métricas en la confirmación manual.
Complementa los diagramas históricos del repositorio académico, sin reemplazarlos.

## C1 — contexto

```mermaid
flowchart LR
  C[Cliente] --> B[BARBEXA Web]
  P[Profesional] --> B
  A[Propietario o administrador de barbería] --> B
  B -->|Identidad| S[Supabase Auth]
  S --> G[Google OAuth]
  S -->|SMTP Auth| R[Resend]
  B -->|Servicios, reservas, imágenes y permisos| API[Backend Supabase]
  B --> M[MapLibre / OpenFreeMap]
  B -->|Destino externo| GM[Google Maps]
```

Yape es un medio registrado manualmente: BARBEXA no conecta con una API bancaria
ni valida transferencias. No existe administrador global. Android está aplazado.

## C2 — contenedores y despliegue real

```mermaid
flowchart TB
  Browser[Navegador Web: Expo / React / Router] -->|HTTPS| Edge[Cloudflare: dominio, TLS y CDN]
  Edge --> Pages[Pages Free: HTML, JS y assets públicos]
  Browser -->|Sesión propia y HTTPS directo| Auth[Supabase Auth]
  Browser -->|JWT de usuario| Functions[Edge Functions: comandos de negocio]
  Browser -->|Consultas autorizadas / RPC| REST[PostgREST]
  Functions --> REST
  REST --> PG[(PostgreSQL: RLS, permisos, constraints y transacciones)]
  Browser -->|Subida o lectura contextual autorizada| Storage[Storage: buckets privados]
  Functions --> Storage
  Cron[Cloudflare Cron: cada 5 min] --> Worker[barbexa-maintenance: solo scheduled]
  Secrets[Workers Secrets: JWT y secreto adicional] --> Worker
  Worker -->|HTTPS fijo, sin rutas públicas| Image[image-command / mantenimiento autenticado]
  Image -->|RPC| REST
  Image --> Storage
  Git[GitHub main] --> CI[Quality]
  CI --> Build[Build público sin secretos]
  Build --> CD[CD protegido: token exclusivo Pages]
  CD --> Pages
  Browser -.->|RUM y estadísticas de frontend| Analytics[Cloudflare Web Analytics / RUM]
  Worker -.-> Logs[Workers Logs: sin Traces]
  Functions -.-> SLogs[Supabase Observability / Logs]
  Monitor[UptimeRobot Free: HTTP cada 5 min] -->|Sondeo externo| Edge
  Monitor -->|Alertas| Owner[Correo del responsable]
```

No API Node propia ni microservicios de negocio. El Worker solo programa el
endpoint existente; no contiene reglas de reserva o procesamiento de imágenes.
Cron/pg_net/Vault de Supabase no se activaron. Sus36migraciones no cambian enP010.
El JWTservice_role del Worker conserva el riesgo documentado de privilegios amplios;
no se entrega a Pages, builds, navegador ni pullrequests. El WAF del dominio propio
no se atribuye a las peticiones directas al dominio Supabase.

## C3 — componentes y dependencias

```mermaid
flowchart LR
  UI[Presentación y rutas Web] --> APP[Casos de uso y estado de aplicación cliente]
  APP --> DOMAIN[Dominio y contratos propios]
  HTTP[Adaptadores HTTP / Auth / Storage / mapas] --> DOMAIN
  Composition[Composition roots cliente] --> UI
  Composition --> APP
  Composition --> HTTP
  Entry[Entrada HTTP Edge] --> ServerApp[Casos de uso servidor]
  ServerApp --> Ports[Dominio y puertos servidor]
  Adapters[Adaptadores PostgREST / Storage] --> Ports
  ServerComposition[Composition roots servidor] --> Entry
  ServerComposition --> ServerApp
  ServerComposition --> Adapters
```

Dominio/aplicación no importan SDK, presentación o persistencia. Los puertos invierten
las dependencias; composición conecta los adaptadores. PostgreSQL vuelve a verificar
identidad, membresía, precio y disponibilidad: una vista cacheada no autoriza escrituras.

## C4 — detalle ejecutado de confirmación de reserva

```mermaid
sequenceDiagram
  participant UI as BookingContentWeb
  participant App as createBookingApplication.confirm
  participant Use as SolicitarReserva
  participant HTTP as ReservaHttpAdapter
  participant Edge as reservation-command / handler
  participant Server as ConfirmarReserva
  participant Adapter as PostgresReservaAdapter
  participant SQL as PostgreSQL RPC
  UI->>App: Confirmar selección
  App->>Use: Entrada y requestId retenido
  Use->>HTTP: confirm
  HTTP->>Edge: HTTPS + sesión, action confirm
  Edge->>Edge: Verificar actor desde sesión
  Edge->>Server: Actor verificado y entrada
  Server->>Adapter: ReservaAtomicaGateway.confirm
  Adapter->>SQL: confirm_booking_paid / confirm_booking
  SQL->>SQL: Permisos, agenda y transacción atómica
  SQL-->>UI: Resultado persistido o error controlado
```

Símbolos y rutas reales: [trazabilidad de reservas](../evaluacion/evidencias/004-reservas/calidad.md).
El último retorno abrevia las respuestas de cada capa, no una llamada directa SQL→UI.

## Dos estrategias de caché

| Estrategia | Objeto y duración | Aislamiento / actualización |
| --- | --- | --- |
| In-Memory, JavaScriptMap | Catálogo, TTL30s, máximo32entradas y deduplicación de peticiones pendientes | Clave usuario/barbería/versión; cambio de identidad invalida; comprobación definitiva de reserva enservidor. Se pierde al terminar el proceso/página. |
| CDN y navegador | JS conhash: un año/immutable; HTMLno-cache yAuthno-store | Artefacto público sin datos privados; build-info/metaSHA trazables, assets verificados yHTML actual observado entre releases. No caché de reservas/sesiones/API. |

Implementación: [catalog-cache.ts](../../src/features/barbershop-operation/infrastructure/catalog-cache.ts)
y [headers de Pages](../../config/production/pages-headers).
[Evidencia CDN](../evaluacion/evidencias/026-produccion-web/README.md) ·
[seguridad Cloudflare: activo/pendiente/no necesario](../../specs/026-preparacion-produccion-web/P010-CLOUDFLARE.md).

HTTP2 ycompresión se verifican por conexión/respuesta; HTTP3 anunciado no equivale
a negociación acreditada. Las protecciones por defecto del proveedor se distinguen
de los ajustes de Dashboard confirmados por el responsable. No se realizaron ataques ni carga enproducción.

## Observabilidad implementada

Métricas frontend (RUM/Analytics), logs del Worker, Observability/Logs de Supabase y
monitor HTTP externo UptimeRobot Free. Workers Traces desactivado; no correlación
distribuida completa acreditada. [Valores iniciales y límites](../entrega/sprint3/OBSERVABILIDAD.md).
UptimeRobot no se integra en el código y no sondea todos los casos de negocio.
HSTS Off en Dashboard coexiste con la cabecera de Pages existente. TTL de navegador
y mínimo TLS distinguen declaración del panel de comprobación HTTP efectiva.

## Revisión Web 027

La revisión 027 cambia únicamente presentación/recursos estáticos del cliente:
menú responsive, controles, calendario y derivados WebP con fallback original.
C1/C2 y despliegue mantienen los mismos servicios, conexiones y fronteras; C3 sigue
con componentes de presentación dependientes del núcleo, sin nuevos puertos de
negocio. No cambia C4 de confirmación, las 36 migraciones, Auth/RLS, Worker ni las
dos estrategias de caché. Las imágenes conservan dimensiones y encuadre salvo la
adaptación responsive necesaria; sin cambios de proveedores o recursos originales.

CD sigue Quality → build público → Pages protegido. [Aceptación y resultados](../../specs/027-responsive-ux-rendimiento-web/resultados.md) y [trazabilidad de publicación](https://github.com/ErwinB23/barberia_app-arquitSoft-02-Erwin/blob/main/docs/sprint3/CIERRE-027.md). Web Analytics/RUM siguen siendo observabilidad, no una medición nueva de LCP/CLS.
