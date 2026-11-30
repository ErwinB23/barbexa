# 026 — Candidato local de producción Web

## P007 completada: estado vigente

Bloqueo de acceso resuelto el 30/11/2026 con la contraseña existente custodiada mediante DPAPI, CA de Supabase y Session pooler con verify-full. Respaldo lógico/restauración/ensayo de diez migraciones y dry-run aprobados; Cloud sigue en 26 migraciones sin cambios. [Resultado y límites de recuperación](P007.md). Los párrafos de bloqueo siguientes describen el antecedente, no el estado actual. P008 no autorizada todavía.

## Antecedente conservado: bloqueo inicial de P007 (30/11/2026)

P007 autorizada por el responsable. Lectura efectiva mediante endpoint `database/query/read-only`, con `transaction_read_only=on`: PostgreSQL 17.11, 26 migraciones aplicadas frente a 36 archivos; las diez pendientes siguen siendo las de imágenes a ubicación (20261129054423–20261130014942). Storage conserva cero buckets y cero objetos: no hay archivos que copiar en este inventario. Inventario y hashes de SQL preservados en carpeta privada con ACL de usuario/SYSTEM bajo `%LOCALAPPDATA%/BARBEXA/backups/026-p007-*`; ubicación exacta en `.artifacts/026-production/p007-status.private.json`. Este inventario **no es un respaldo de la BD**.

Solo está disponible el token Management limitado de lectura cifrado con DPAPI. No hay contraseña PostgreSQL en los accesos comprobados; el pooler devuelve un marcador. La ayuda de CLI 3.1.0 declara `database_write` para `db dump` y `db push` remotos sin contraseña. No se amplió el token, no se solicitó acceso de escritura ni se intentaron operaciones de roles remotos. Tampoco se ejecutó el dry-run: su nombre no garantiza ausencia de operaciones preparatorias de conexión y el procedimiento exige respaldo/ensayo anteriores.

Requisito para continuar: facilitar por custodia privada la contraseña **existente** de conexión PostgreSQL del proyecto, sin restablecerla, imprimirla o incluirla en Git; no es la clave API ni el token Management. Con conexión nativa se verificará el alcance efectivo sobre Auth, Storage, historial, propietarios y ACL antes de declarar completo el dump. Si se prefiere un rol dedicado de lectura, su creación/grants necesita autorización separada y permisos suficientes sobre todos esos esquemas, sin omisiones por RLS; no se crea automáticamente. No es necesario autorizar `database_write` del token como solución por defecto.

Respaldo PostgreSQL, restauración aislada, ensayo de migraciones y dry-run: **no ejecutados**. Integridad de una restauración y compatibilidad posterior: todavía no acreditadas en P007. No iniciar contenedores ni restaurar copias antiguas para sustituir esta comprobación. Siguiente: desbloquear conexión y completar P007; P008 permanece condicionada a sus resultados y autorización.

30/11/2026. P004–P006 autorizadas; ninguna operación remota. Plan Free confirmado por el responsable: egress 0,10/5 GB, BD 36/500 MB, MAU 11/50.000, Storage 0/1 GB, logs 0,10/1 GB y consulta 0/100 GB. Son valores del Dashboard comunicados por el responsable, no una nueva lectura de facturación. No contratar Pro.

## Cambios

- Adaptadores de imágenes/favoritos/reseñas/ubicación admiten únicamente LOCAL actual o el proyecto HTTPS exacto, con opt-in. Cloud requiere clave publicable y JWT de usuario con emisor del proyecto; el servidor sigue verificando firma/sesión y autoridad. Se mantienen rechazos de redirecciones, cuenta cambiada, recibos y contexto. La comprobación local del payload JWT no sustituye su validación criptográfica por Auth/servidor.
- Composición requiere EXPO_PUBLIC_CLOUD_ASSETS_REVISION=20261130014942 para habilitar los cuatro módulos en Cloud. Sin esa revisión permanecen apagados. Solo configurar build público después de P007/P008; compilar ahora no activa Cloud. Release Web acepta origen canónico y callbacks aprobados. Funcionalidades ya existentes de Google/atención/reprogramación/perfil profesional conservan activación productiva explícita.
- ImageService admite el proyecto aprobado, conserva flag de apagado, límites y pipeline 019. Mantenimiento en Cloud exige JWT service_role compatible con gateway y secreto adicional de 32–128 caracteres; sin configuración devuelve 503, usuario/navegador devuelve 403. LOCAL mantiene su contrato. Payload leído con límite 128 bytes, lote máximo 20, presupuesto 45 s antes de siguiente objeto; la llamada en curso tiene sus timeouts, no es un hard kill a 45 s. Leases de 120 s recuperan elementos no procesados.
- SQL preparado en supabase/operations/026-image-cleanup.sql, fuera de migraciones: guardia de autorización, secretos en Vault, intervalo 5 min, timeout HTTP de 100 s. No ejecutado ni instalado. Mismo nombre de job evita duplicación al programar nuevamente. Operación mediante servidor, sin secretos incrustados ni datos de Cloud en Git. Inspeccionar resultados pg_net/cron y fallos, sin registrar headers.
- Exportador scripts/export-web-production.mjs valida cinco campos públicos, limpia secretos/configuración heredada y compila sin dotenv a una carpeta nueva en .artifacts. Copia headers y redirección www; no tiene comandos de despliegue. config/production contiene plantillas sin credenciales.

## Presupuesto Free

Cada 5 min supone 288 invocaciones/día, 8.640/30 días u 8.928/31 días para limpieza, además de operaciones reales. Conservar lote 20, sin duplicar consultas ni limpieza en cada visita. Límites de archivo 5 MiB, transformación propia WASM y sin transformación de pago. Las lecturas privadas no se cachean en CDN: medir egress de Storage/Functions y logs antes de elevar tráfico. Umbrales operativos recomendados: revisar 50 %, alertar 80 % y detener nuevas cargas/publicación si se aproxima 100 %; no son cuotas adicionales implantadas ni cambian thresholds académicos. El plan Free no garantiza disponibilidad mensual; no ejecutar k6 Cloud para dimensionarlo.

## Verificación

Logs y artefactos nuevos privados en .artifacts/026-production/: focused-final.log, maintenance-tests.log, check-final.log, openapi.log, openapi-tests.log, export-production.log, candidate-verification.json y wasm-package-final.json. Empaquetado Edge local con static_files, WASM idéntico por SHA-256 y compilación WebAssembly aprobada. No es una ejecución alojada en Cloud ni acredita su lectura real de disco allí; esa comprobación acotada sigue en P008.

No hubo instalación de dependencias, nuevas migraciones, modificaciones de datos ni servicios, k6/Playwright/monitorización, cambios Cloud/DNS/Actions, staging, commits o push. Solo se ejecutó el empaquetador en el contenedor ya activo; temporal exclusivo y bundle ignorado.

## Continuación

P007: respaldo privado PostgreSQL y Storage separados, restauración/ensayo, dry-run exacto con skip-vault y destino explícito. P008: autorización para migraciones/Edge/configuración/mantenimiento y publicación Git. P009: Pages/DNS/HTTPS/CD protegido. No confundir el candidato compilado con backend actualizado ni dominio desplegado.

## Resultado técnico por controles

- Pruebas focalizadas de configuración/transporte/arranque: 20 aprobadas; control final específico de producción: 8 aprobadas. No sumarlos como casos únicos.
- Mantenimiento/cola: 6 aprobadas. Servidor completo: 162 de lógica/adaptadores y 30 del decodificador real.
- Primera pasada general: runner cliente 635 y suite cliente 728 aprobadas, checker servidor 47 aprobado. Una prueba de junction falló por EPERM del sandbox; repetida fuera del sandbox: 18/18.
- Cobertura: núcleo cliente 100 % líneas/funciones y 93,96 % ramas; servidor 100 % líneas/funciones/ramas después de añadir caso negativo de operación desconocida de galería. Se conserva el umbral 100 % del servidor.
- OpenAPI válido y 4 pruebas aprobadas. Exportación productiva: 65 archivos/7.527.256 bytes; máximo 2.076.015 bytes, compatible con límite 25 MiB por archivo de Pages. Sin claves privadas detectadas por los patrones revisados, no certificación de auditoría integral de seguridad.
- Segundo `npm run check` completo fuera del sandbox: **exit 0**, registrado en `check-confirmed.log`. P004–P006 completadas localmente; P007–P010 no ejecutadas.
