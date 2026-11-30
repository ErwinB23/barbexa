# P008 — Resultado de intervención Cloud

## Cierre P008: ejecución programada real (30/11/2026)

**P008 completada.** Credencial Cloudflare existente DPAPI reutilizada; Worker
`barbexa-maintenance` desplegado primero sin trigger, luego dos Workers Secrets
y exactamente un `*/5 * * * *`. Solo handler `scheduled`; `workers.dev` y previews
deshabilitados, sin dominios ni rutas públicos. No DNS/Pages/Supabase modificados.

Primer evento real falló con `MAINTENANCE_TRANSPORT_FAILED`/CPU0ms/wall1ms antes
de HTTP. Causa reproducida sin secretos: runtime rechaza `redirect:error`.
El flag de compatibilidad descrito por la documentación no existe en el runtime
instalado; no adelantar fecha ni aumentar límites. Se suspendió cron, preservó
intento y corrigió a `redirect:manual` + rechazo de todo HTTP distinto de200.
No seguir Location, reenviar secretos ni reintentar. Regresión301/302/303/307/308,
12comprobaciones focalizadas y reproducción local aprobadas.

Correctivo [42f72d7](https://github.com/ErwinB23/barbexa/commit/42f72d78a716b9c64eb5e3318044917ba8ebaf45),
[CI46515856621 aprobada](https://github.com/ErwinB23/barbexa/actions/runs/46515856621)
antes del despliegue. Versión activa `d4bce008-69b6-4c59-8beb-3e791b6db6c9`.
Evento programado real **30/11/2026 16:40:05 Lima /21:40:05 UTC**:
outcome `ok`, completed0, failed0, excepciones0, CPU1ms, wall1151ms.
No hubo trabajos elegibles; cero completados es resultado real, no prueba de borrado
nueva. Se reutiliza la limpieza/leases/referencias activas acreditada previamente.

Consulta `read-only` posterior:12huellas de reservas/items/pagos/referencias/objetos
idénticas al estado previo;36migraciones,3usuarios,3perfiles,2barberías,4membresías,
8reservas. Dos buckets privados;Cron/pg_net ausentes,Vault0. La primera comparación
local con el manifiesto histórico trató siete tablas ausentes como diferencias;
se conservó esa salida, se acreditó que estaban vacías y se compararon sus huellas
antes/después. Cinco tablas comparables históricas también idénticas.

JWTservice_role existente + secreto adicional solo WorkersSecrets, sin archivos en
claro ni credenciales en Git/Pages/navegador/logs. Riesgo residual de privilegios
globales del JWT y rotación compartida conservado en contrato/README del Worker.
Timeout100s/lote20/leases120s/verify_jwt sin cambios. No se activaron servicios
pagados ni se modificó facturación. `usage_model:standard` es un dato de modelo,
no una prueba del plan de facturación; la consulta de suscripciones devuelve403
por el token limitado, sin ampliarlo. Presupuesto previsto288invocaciones/día;
CPU observada bajo10ms y consumo compatible con Free, sin acreditar carga futura.

Evidencia privada `.artifacts/026-production/worker-real-cron-success.json`,
`worker-real-cron-sanitized.ndjson` (incluye fallo), `worker-redirect-before.json`,
`worker-redirect-after.json`, `worker-integrity-before-reviewed.json`,
`worker-integrity-after.json`, `worker-cloudflare-*.json`, `worker-redirect-ci.json`.
Los párrafos siguientes conservan antecedentes ya superados. Siguiente:P009PagesFree,
dominio canónico/HTTPS/caché/CDprotegido, no ejecutada en este bloque.

## Decisión posterior: Worker Free (30/11/2026)

Responsable acepta146ec31/CI y descarta Cron/pg_net/Vault tras confirmar la
[limitación oficial de ACL administradas](https://supabase.com/kb/troubleshooting/revoking-access-to-pg_net-objects-has-no-effect-0bbc16).
Se prepara `barbexa-maintenance`:9pruebas Worker y2controles de configuración aprobados; bundle Wrangler4.169.1
validado sin despliegue. image-command no se modifica ni se reconstruye. Estado
Cloud/data/extensiones se conserva según evidencia previa, sin nueva intervención.
P008 permanece abierta hasta autenticación Cloudflare y ejecución programada real
segura. [Acceso único, riesgo JWT y activación](../../workers/barbexa-maintenance/README.md).
Los apartados siguientes son antecedentes; no se intentará modificar ACL de pg_net.

## Estado vigente tras correctivo

JWT explícito corregido en [146ec31](https://github.com/ErwinB23/barbexa/commit/146ec3171bbb383b4787475af15d31ceeb9c0444); [CI46501519047](https://github.com/ErwinB23/barbexa/actions/runs/46501519047) aprobada9min02s antes del despliegue. Seis archivos del correctivo:composición,selectorconfiguración,pruebas,plantilla de secretos,contrato y operaciónSQL. Sin frontend ni nuevas migraciones. JWTemitido porSupabase ya habilitado y vigente,ninguna clave creada/reactivada/JWTprivilegiado generado. Su revocación global afecta al conjunto de claves heredadas; detener solo mantenimiento mediante config/secreto no equivale a revocarlo globalmente.

Siete pruebas focalizadas aprobadas;selectorconfiguración100%líneas/funciones/ramas. EnCloud:JWTservicio+secreto correctos→200;JWTincorrecto→401;usuarioreal,secreto/origenincorrectos→403;comandoarbitrario→400. Prueba de limpieza con1usuario/2imágenes nuevos sintéticos:llamadas concurrentes completan0y3trabajos sin fallos;repetición0;imagen vigente y bytes preservados;obsoleta ystaging eliminados. Vencimientos adelantados exclusivamente de sus trabajos sintéticos,no cambió la retención productiva. Todo su contenido/usuario retirado.67huellas de datos sin cambios frente al cierre anterior;36migraciones/3usuarios/8reservas/0objetos.

**P008 sigue parcial por permisos de pg_net, no por autenticación.** La operación de activación se revirtió completamente ante `permission denied for function _crypto_aead_det_encrypt`:el REVOKEglobal sobre funcionesVault también intenta tocar funciones internas no delegadas. Una prueba sintética de create_secret conROLLBACK sífunciona sin ese REVOKE;no modificar la criptografía administrada.

Ensayo adicional revertido confirma quepg_net0.20.4crea esquema/cola como supabase_admin con permisosPUBLIC. Como postgres,REVOKEsobre esquema/cola advierte que no puede retirar privilegios;anon/authenticated siguen teniendoUSAGE/SELECT/INSERT. postgres no puedeSETROLEsupabase_admin. No introducir AuthorizationJWT en esa cola bajo esas condiciones. No significa que se hayan expuesto secretos:extensiones/job/Vault no quedaron instalados/configurados,todos los ensayos revirtieron y no se guardaron las credenciales.

Próximo mínimo:obtener un procedimiento soportado que restrinja la cola bajo su propietario y conservar solo los contratos delegables deVault;validar permisos efectivos antes de guardar secretos/activarjob. Un PATManagementmás amplio no concede por sísolo propiedad sobre objetos PostgreSQL;no ampliar permisos por suposición ni solicitar credencialsupabase_admin de plataforma. La ejecución automática5min/ausencia deduplicados/consumo programado no están acreditados porque no se activó eljob. No cerrarP008 ni afirmar preparación completaP009.

El tokenManagementtemporal **puede revocarse ahora**:la configuración y despliegue correctivos finalizaron;el producto no usa esePAT. Evidencia privada:maintenance-correction-result.json,maintenance-cloud-checks.json,maintenance-fix-ci.json,maintenance-final-state.json y pruebas de permisos revertidas en.artifacts/026-production. No otra publicaciónGit;los cierres documentales quedan locales. Los apartados siguientes conservan antecedentes del bloqueo403 ya resuelto.

30/11/2026, Lima. Proyecto exclusivo `vuoncrtkkkquvddunrxx`, candidato publicado27386e93c75a20fa270aaa001dc7a550f48732ce/CI46482023651. Supabase Free conservado. Backend parcialmente completado; no frontend, Pages, DNS, repositorio académico ni nuevas publicaciones Git.

## Completado

- Token temporal limitado recibido mediante DPAPI. Lectura previa aprobada:27hashes del respaldoP007 intactos,67huellas de tabla/esquema sin deriva y dry-run exactamente diez pendientes. No nuevo respaldo ni repetición de campañas.
- `db push --skip-vault --remote=vuoncrtkkkquvddunrxx --yes` aplicado:36migraciones. Sin seed/include-all/include-roles/repair/reset. Cuerpos/firmas/RLS/índices/triggers/restricciones coinciden con el ensayo. Propietario de algunos objetos nuevos es postgres en Cloud frente a supabase_admin en el ensayo; permisos efectivos servicio/usuarios verificados. RPC image_command/publish/fail/cleanup:service_role autorizado,anon/authenticated denegados. Cero índices inválidos/tablas públicas sinRLS; restricción RealtimeNOTVALID heredada conservada.
- Buckets privados `image-staging` (PNG/JPEG/WebP) e `image-assets` (PNG/WebP),5MiB. Sin importar archivos/cuentas/fixtures locales.
- image-command desplegada con JWT activo. Envío API de fuentes devolvió413; empaquetado localDocker funcionó(script5MB). Otras cuatro funciones conservaron fuentes; la actualización de secretos reinició sus revisiones. Metadatos observados:image-commandv2,ensure-profilev4,create-barbershopv4,barbershop-operationv8,reservation-commandv5,todasACTIVE/JWTtrue. Un número de revisión no sustituye cotejo de código.
- Dos cuentas sintéticas nuevas `@example.invalid`,sin correos enviados, permitieron verificar sesiones reales, preparación/subida, JPEG→WebP mediante WASM alojado, persistencia/lectura privada, recibo idempotente y aislamiento. Usuario ajeno recibió404NOT_AVAILABLE para upload ajeno, ocultando existencia. Una expectativa inicial403 del verificador se corrigió sin cambiar producto; evidencia conservada. Retiro por caso de uso y eliminación exclusiva de2objetos/2usuarios/filas de esta validación completados.
- CORS probado en cincoEdge:dominio canónico ylocalhost8081→204/origen exacto;origen ajeno→403. Token inválido→401. No recorridos visuales ni k6.
- AuthSiteURL https://barbexastyle.online,callbacks y ruta real `/auth/reset-password` añadidos; todos los redirects anteriores preservados. Se añadieron también destinos/recovery previos del procedimiento; no retirarlos silenciosamente. Google/Resend/configuración SMTP y recuperación local conservados por comparación de valores,sin mostrar secretos ni correo de prueba. No acredita aceptación pública delfrontend aún no desplegado.
- Final:3usuarios,3perfiles,2barberías,4membresías,8reservas,8atenciones,31eventos,2reportesYape,0objetos. Huellas de65tablas originales de datos idénticas; solo cambian storage.buckets y supabase_migrations.schema_migrations. Sin superposiciones.

WASM ejecutó realmente la transformación; límites del candidato192MiBImageMagick/2s y delruntime no se aumentaron. No se midió separadamente pico de memoria/CPU delworker enCloud: no inventar medidas a partir de latenciaHTTP ni atribuirle una campaña de capacidad.

## Bloqueo real: autenticación de mantenimiento

El handler devuelve403 incluso con JWTservice_roleválido y secreto dedicado correcto. Diagnóstico por hashes, sin exponer claves:

- `BARBEXA_IMAGE_MAINTENANCE_SECRET` del runtime coincide conDPAPI.
- `SUPABASE_SERVICE_ROLE_KEY` del runtime coincide con la clave moderna del proyecto (`sb_secret_…`), no con el JWT heredado service_role.
- `composition.ts` entrega ese valor directamente como `serviceToken`; maintenance-handler exige igualdad exacta contra AuthorizationBearer. Elgateway conserva verify_jwt=true, por lo que la clave moderna no sustituye a unJWTenAuthorization.

No es contraseña incorrecta, falta de permisosManagement o falloWASM. No cambiar claves reservadas, desactivar JWT ni eliminar la comprobación. Cron/pg_net no instalados,Vault0entradas y ningún job activado. Pruebas de usuario/browser/secretoincorrecto rechazan acceso; éxito de mantenimiento/leases/cola enCloud sigue pendiente, aunque unitarias/locales previas aprobadas. Antes de la prueba acotada del endpoint se confirmó cero trabajos ejecutables; no se borraron archivos ajenos.

Cambio mínimo propuesto, **no aplicado**: una credencial JWTservice_roleexplícita para mantenimiento (p.ej.`BARBEXA_IMAGE_MAINTENANCE_JWT`), separada de la clave moderna que usanStorage/RPC. Conservar gatewayJWT,secreto adicional,originprohibido,lote20,presupuesto45s,timeout100s,leases e idempotencia. Ajustar composición/validación de configuración y sus pruebas focalizadas; desplegar únicamente image-command y configurar su secreto. Es desviación del candidato publicado,requiere aprobación antes de implementarla. No requiere editar migraciones ni nuevas funciones de negocio.

Después:validar endpoint,activar operaciónCron/pg_net/Vault separada de las36migraciones y observar respuesta deljob; entonces P008 puede cerrarse y continuarP009. No repetir cargaWASM o integración yaaprobadas sin cambios que las invaliden.

## Evidencia y token temporal

Evidencia operativa privada en `.artifacts/026-production`:p008-migrations-result.json,p008-rpc-integrity.json,p008-functions-result.json,p008-config-result.json,p008-cloud-validation.json e intentos previos,p008-synthetic-state.private.json,p008-final-data.private.json,p008-final-schema.private.json,p008-final-maintenance.json,p008-backend-result.json. Respaldos/DPAPI fueraGit; no publicar resultados crudos.

El token Management temporal no se usa en runtime ni se colocó enVault. Puede revocarse ahora si se pausa; para el despliegue correctivo haría falta un token equivalente. Si se continúa enseguida,conservarlo solo hasta verificar la corrección yCron,revocándolo inmediatamente después. No revocar las credenciales internas de servicio/mantenimiento como si fueran el PATtemporal.
