# BARBEXA — mantenimiento independiente

Worker Free `barbexa-maintenance`; solo `scheduled()`, cada cinco minutos UTC
(`*/5 * * * *`). Sin `fetch`, rutas, previews ni `workers.dev`. No publica el
frontend ni cambia DNS. **P008 cerrada30/11/2026:** evento programado real16:40:05
Lima, outcomeok,completed0/failed0,0excepciones,CPU1ms/wall1151ms e integridad
posterior aprobada. [Resultado y trazabilidad](../../specs/026-preparacion-produccion-web/P008-CLOUD.md).

## Contrato y riesgo residual

Destino HTTPS fijo de `image-command` del proyecto `vuoncrtkkkquvddunrxx`.
POST cleanup sin Origin, `redirect: manual` y rechazo de todo HTTP distinto de200:
no seguir Location ni reenviar credenciales; sin reintentos. `redirect: error`
no es compatible con el runtime desplegado y fallaba antes de enviar la petición.
Workers Secrets:
`BARBEXA_IMAGE_MAINTENANCE_JWT` y `BARBEXA_IMAGE_MAINTENANCE_SECRET`.
Se reutilizan las credenciales existentes; no PAT Supabase ni clave moderna
`sb_secret_*` para Authorization. `verify_jwt` permanece activo.

El contrato vigente compara el JWT service_role configurado y el secreto adicional;
un JWT de usuario/anon no sirve. No hay una credencial de menor privilegio compatible
sin modificar ese contrato. **Riesgo residual de esta alternativa:** una
extracción del JWT desde la cuenta Cloudflare permitiría operaciones privilegiadas
en Supabase, con bypass RLS; el secreto adicional solo protege mantenimiento, no
los demás servicios del proyecto. El destino fijo evita desviar credenciales desde
entradas del evento, pero no limita el poder del JWT robado. Acceso a Cloudflare
restringido/MFA, token de despliegue temporal, no imprimir bindings, no entregar
secretos a Pages ni al navegador. No generar JWT ni reactivar claves deshabilitadas.
Revocación global del JWT heredado implica rotación/deshabilitación con impacto
compartido; eliminar el trigger y rotar el secreto solo suspende mantenimiento.

Timeout total 100 s, respuesta limitada a 1 KiB y contadores enteros cuyo total
no supera 20. HTTP distinto de 200, respuesta inválida o failed>0 producen fallo
explícito. Logs únicamente código fijo, HTTP numérico, contadores y duración;
no cuerpos, cabeceras, rutas de objetos ni excepciones recibidas. La cola019,
leases120 s, lote20, presupuesto45 s e idempotencia permanecen en el backend.

288 invocaciones/día, una petición saliente por invocación; Free permite
100.000 peticiones/día, 10 ms CPU y 128 MB. La espera HTTP no es CPU. No habilitar
Paid, CPU ampliada, KV, R2 ni servicios adicionales. Validar CPU real al desplegar;
las pruebas Node no acreditan por sí solas el presupuesto del runtime alojado.

## Un único procedimiento de acceso para Worker y Pages

En [API Tokens](https://dash.cloudflare.com/profile/api-tokens), crear token
personalizado temporal `BARBEXA-P008-P009`, restringido **solo a la cuenta elegida**:

- Account → Workers Scripts → Edit (API: Workers Scripts Write; incluye Cron y tail).
- Account → Cloudflare Pages → Edit (posterior P009).
- Account → Account Settings → Read (verificación del destino).

No Global API Key, DNS Edit, Zone Edit ni permisos Supabase. Copiar Account ID
desde el panel. No pegar token en el chat ni en comandos. Desde la raíz, ejecutar:

```powershell
.\scripts\cloudflare-auth.ps1
```

Solicita Account ID y token oculto, verifica la cuenta por HTTPS y guarda
`%LOCALAPPDATA%\BARBEXA\credentials\cloudflare-production.clixml`, cifrado DPAPI
para este usuario Windows. No prueba permisos de escritura, no despliega y no
activa facturación. Si el token no permite las operaciones documentadas, detenerse
ante el error sanitizado; no ampliarlo automáticamente.

## Secuencia del operador después de disponer de acceso

1. Cargar DPAPI solo en memoria, comprobar cuenta, plan Free y que no exista otro
   Worker/job BARBEXA. Wrangler fijado `4.169.1`; no nueva dependencia del producto.
2. Primer despliegue con copia temporal de configuración **sin triggers**, rutas
   y workers.dev deshabilitados; conservar main absoluto al generar esa copia.
3. Cargar ambos secretos existentes desde sus archivos DPAPI mediante stdin de
   `wrangler secret bulk`, sin archivos de secretos, argumentos o logs en claro.
   No copiar el PAT de Supabase. Confirmar solo nombres de bindings.
4. Desplegar configuración canónica después de CI aprobada para ese SHA y verificar
   que hay exactamente un trigger `*/5 * * * *`, cero rutas y subdominio/preview
   deshabilitados. No duplicar jobs con otro nombre. Supabase Cron/net/Vault quedan
   inactivos; no ejecutar el SQL retirado de operations.
5. Observar mediante tail **un evento cron real**, no el endpoint de pruebas local.
   Propagación del trigger puede tardar hasta 15 min. Guardar evidencia sanitizada:
   SHA/versionID, cron, scheduledTime UTC, outcome, CPU/wall time y resultado.
   Confirmar conservación de referencias/integridad con lecturas focalizadas.
   Un resultado completed=0 es válido si no había objetos elegibles; no inventar
   trabajo ni repetir pruebas de imagen. Cerrar P008 solo con esa evidencia.
6. Suspensión: retirar únicamente el trigger del Worker; no borrar objetos ni
   restaurar la BD. Ante exposición, rotar secretos y evaluar revocación global JWT.

## Verificación reproducible, sin llamadas reales

```powershell
node --test tests/integration/production/maintenance-worker.test.mjs
$workerOutput = Join-Path $PWD '.artifacts/026-production/worker-bundle'
npx.cmd --yes wrangler@4.169.1 deploy --dry-run --config workers/barbexa-maintenance/wrangler.json --outdir $workerOutput
```

P009 conserva Pages Free como hosting principal. La misma autenticación permite
preparar el proyecto Pages posteriormente; no se crea ahora. CD protegido y token
Pages separado de los secretos Supabase; ninguna ejecución PR recibe estos últimos.
Dominio canónico `barbexastyle.online`, DNS/HTTPS/caché pendientes de P009 autorizada.

Fuentes: [Cron](https://developers.cloudflare.com/workers/configuration/cron-triggers/),
[Secrets](https://developers.cloudflare.com/workers/configuration/secrets/),
[límites](https://developers.cloudflare.com/workers/platform/limits/),
[Pages](https://developers.cloudflare.com/pages/how-to/use-direct-upload-with-continuous-integration/),
[pg_net administrado](https://supabase.com/kb/troubleshooting/revoking-access-to-pg_net-objects-has-no-effect-0bbc16).
