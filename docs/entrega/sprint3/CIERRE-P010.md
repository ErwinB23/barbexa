# P010 — Aceptación pública, limpieza y reapertura

30/11/2026, America/Lima. **P010 y especificación 026: cierre autorizado por el responsable.**
URL: https://barbexastyle.online. Versión restaurada: d4f9a485c02f454aa002e36c2e218286d8f8e38a.
[CI/build/CD acreditada](https://github.com/ErwinB23/barbexa/actions/runs/46525077941).
Esa ejecución corresponde a la reapertura. La publicación documental posterior
genera su propia CI/CD: [ejecuciones de main](https://github.com/ErwinB23/barbexa/actions/workflows/quality.yml),
con build-info.json para el SHA desplegado. No se sustituye la evidencia histórica.

## Evidencia de cierre técnico

| Área | Resultado |
| --- | --- |
| Aceptación funcional | M01–M16 confirmados por el responsable. Sin navegadores, resoluciones ni métricas inventados; observaciones responsive/UX anteriores pendientes. |
| Autorización de limpieza | Responsable confirmó las seis cuentas y todos los datos de negocio como pruebas, incluida P01 de un amigo que probó Google. No fue necesario aviso ni espera; no se enviaron mensajes. |
| Respaldo privado | 83 tablas, roles/permisos y configuración DPAPI;18 archivos/5.797.970 bytes. Manifiestos SHA256 y restauración aislada verificados. Fuera de Git, ACL privada. |
| Ensayo específico | Selección de seis cuentas ensayada en PostgreSQL aislado, sin red ni puertos. Datos restaurados idénticos,42 tablas de negocio limpiadas; controles restaurados antes del commit. Auth/Storage se eliminaron realmente mediante sus APIs, no se emularon esas APIs en el clon. |
| Cloud | Eliminadas6 cuentas,4 barberías,11 reservas y sus dependencias, y18 objetos. PostgreSQL/Auth/Storage verificados en cero antes de reabrir. |
| Integridad |36 migraciones intactas; esquema, funciones, triggers, índices, restricciones, permisos, RLS, categorías/enums esenciales y dos buckets privados conservados. |
| Mantenimiento | Retirados únicamente44 triggers y una función temporales. Igualdad exacta de estructura original comprobada dentro de la transacción y después. |
| Auth y correo | Configuración original completa idéntica, Google/correo y registros habilitados, secretos/SMTP y redirects conservados. No se configuró nuevamente Google ni Resend. |
| Worker | Cron original único `*/5 * * * *` reactivado. Código, Secrets y límites conservados. Evento programado real posterior: outcome ok, completed 0 / failed 0, cero excepciones, CPU 1 ms y wall 918 ms. No se invocó manualmente. |
| Frontend | Rollback de Pages al despliegue aprobado22b1882b-f407-4a1c-9229-5e287426312d; SHA público coincide. Página de mantenimiento retirada; cuatro rutas HTTP200 sin crear sesiones. |
| HTTPS/caché | Validación TLS normal; www→301 canónico. HTML no-cache, callback Auth no-store, asset versionado immutable/HIT. Map cache de catálogo sin cambios. |
| Datos nuevos de prueba | Ninguna cuenta ni registro de negocio creado por el agente tras limpiar. No k6, Playwright ni repetición del recorrido funcional público. |

## Recuentos verificados

| Elemento | Resultado al verificar la reapertura |
| --- | ---: |
| Usuarios / perfiles / identidades / sesiones / refresh tokens |0|
| Barberías / profesionales / membresías |0|
| Servicios / horarios / reservas / ítems / eventos |0|
| Atención / pagos / reportes Yape |0|
| Favoritos / reseñas / notificaciones / invitaciones |0|
| Fotografías / QR / galerías / referencias / recibos / cola de imágenes |0|
| Objetos y cargas multipart Storage |0|
| Migraciones / buckets privados conservados |36 / 2|

Los ceros corresponden a las consultas registradas. Las altas legítimas posteriores
a la reapertura deben conservarse: no ejecutar otra limpieza global por comparar
el servicio con esta tabla. Los logs de seguridad administrados y respaldos privados
no se borraron como si fueran registros funcionales de las barberías.

## Trazabilidad y antecedentes conservados

- [Consentimiento para las seis cuentas](../../evaluacion/evidencias/026-produccion-web/P010-consentimiento-limpieza.json).
- [Limpieza final y todos los recuentos](../../evaluacion/evidencias/026-produccion-web/P010-limpieza-final.json).
- [Estructura original restaurada](../../evaluacion/evidencias/026-produccion-web/P010-estructura-restaurada.json).
- [Auth, cron, rutas, SHA, HTTPS y caché](../../evaluacion/evidencias/026-produccion-web/P010-reapertura.json).
- [Consulta posterior a la reapertura](../../evaluacion/evidencias/026-produccion-web/P010-conteos-reapertura.json).
- [Aceptación del responsable](../../evaluacion/evidencias/026-produccion-web/P010-aceptacion-responsable.json).
- [Bloqueo inicial por cuenta nueva](../../evaluacion/evidencias/026-produccion-web/P010-limpieza-resultado.json) y [ventana de mantenimiento](../../evaluacion/evidencias/026-produccion-web/P010-mantenimiento.json).

[Evento programado tras reactivar](../../evaluacion/evidencias/026-produccion-web/P010-worker-reactivado.json).

## Límites y cierre documental

k6 acredita lectura 1.000 VU y mezcla 100 VU en laboratorio, no rendimiento Cloud;
2.000 VU siguen pospuestos. EQ-05 es una hora local, no disponibilidad mensual ni
del servicio publicado. Android y mejoras responsive/UX están aplazados. Se conservan
los alcances históricos parciales de EQ-02/08/09 sin reescribir sus criterios.

Credenciales administrativas: revocación comprobada (ambos HTTP 401) y dos copias
DPAPI retiradas; otras cinco credenciales intactas por hash, Pages CD y auditoría
HTTP 200. [Evidencia](../../evaluacion/evidencias/026-produccion-web/P010-credenciales-retiradas.json).
El [resultado anterior HTTP 200](../../evaluacion/evidencias/026-produccion-web/P010-revocacion-verificacion.json)
se conserva como antecedente; no representa el estado actual.

Configuración Cloudflare y observabilidad confirmadas por el responsable:
[métricas/logs/monitor externo](OBSERVABILIDAD.md). Se documentan muestras breves,
causas históricas desconocidas, HTTP/3 sin negociación acreditada, mínimo TLS sin
prueba de rechazo inferior y TTL de Dashboard no leído directamente. HSTS de Pages
permanece presente aunque el toggle de Dashboard esté Off. Son límites explícitos,
no configuraciones nuevas requeridas para el cierre autorizado.

La publicación documental de ambos repositorios está autorizada. Se verifica main,
CI/CD y URL al publicar; el SHA exacto pertenece al commit y a su ejecución, sin
insertar un SHA autorreferente en el propio commit. Token de auditoría evaluado:
no necesario para 026, revocable por su titular; conserva su copia hasta comprobar
revocación. Pages CD y secretos operativos conservados. No se generan nuevas
cuentas ficticias ni se repite la limpieza sobre altas legítimas.

No iniciar el informe final ni mejoras responsive/LCP/CLS; quedan para otro bloque.

[Índice Sprint3](INDICE.md) · [C4 y despliegue](../../arquitectura/DESPLIEGUE-WEB.md) ·
[Credenciales](../../../specs/026-preparacion-produccion-web/P010-CREDENCIALES.md).
