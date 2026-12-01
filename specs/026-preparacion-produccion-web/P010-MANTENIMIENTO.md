# P010 — Ventana temporal antes de la limpieza

**Resultado vigente: limpieza completada y producción reabierta.** P01 fue confirmada por el responsable como prueba de un amigo mediante Google; no requirió aviso ni espera. Las seis cuentas, los datos de negocio y 18 archivos se eliminaron por la selección autorizada. Controles y configuración originales restaurados. [Resultado final](../../docs/entrega/sprint3/CIERRE-P010.md). Los apartados siguientes conservan el procedimiento y estado histórico, no la situación actual.


30/11/2026, America/Lima. **Antecedente: mantenimiento activo entonces; limpieza y reapertura pendientes en ese corte.**
El responsable informó que compartió el enlace y pueden existir registros externos.
No se presume que las cuentas posteriores al inventario sean pruebas.

## Estado aplicado y verificado

| Control | Estado |
| --- | --- |
| Pages | Página estática sencilla de mantenimiento, sin JS ni servicios externos; rutas `/`, `/account` y `/sign-in` muestran el aviso. HTTP200 de mantenimiento, no aceptación funcional. Cache-Control no-store/no-cache. |
| Auth | disable_signup=true; external_email_enabled=false; external_google_enabled=false. Los ajustes públicos de Auth confirman ambos proveedores deshabilitados. |
| Configuración de correo/Google | Comparación con copia DPAPI original: ningún campo distinto fuera de esos tres interruptores. Secretos, SMTP, Site URL y redirects conservados. |
| Sesiones ya abiertas | Barrera temporal BEFORE INSERT/UPDATE/DELETE en las42tablas de negocio, auth.users y storage.objects:44triggers. Bloquea operaciones del navegador y RPC con privilegios de servidor invocadas mediante PostgREST. No rota JWT ni cambia RLS/grants existentes. |
| Canal de limpieza | SQL administrativo reservado; DELETE de Auth/Storage limitado a los contextos de sus APIs administrativas. INSERT/UPDATE de imágenes bloqueados también para el adaptador del servidor. No usar DELETE SQL sobre storage.objects. |
| Worker | Cron suspendido: cero schedules; código, Secrets y configuración conservados. La barrera de BD también impide modificar su cola desde invocaciones ya iniciadas. |
| Infraestructura | Dominio, DNS, HTTPS, CDN y workflow CI/CD conservados. Solo mecanismos existentes y gratuitos; sin commits/push ni nueva ejecución de CI. |

Los tokens/sesiones existentes no se presentan como revocados criptográficamente.
La protección relevante es que no pueden escribir negocio ni imágenes durante la
ventana. Los registros de seguridad y metadatos de sesión administrados por Auth
no se confunden con datos de negocio ni se purgan indiscriminadamente.

La barrera y su retirada se probaron antes en el clon aislado ya existente:
**7 comprobaciones aprobadas**, incluyendo sesiones Auth, INSERT Storage autenticado
y service_role, escrituras SECURITY DEFINER mediante authenticator, canal SQL
administrativo y recuperación exacta de estructura. Pruebas con rollback; ningún
nuevo dato sintético persistente. En Cloud, una escritura noop de usuario
autenticado fue rechazada. Los controles originales continúan habilitados.

## Inventario y respaldo bajo bloqueo

6usuarios/6perfiles,4barberías,11reservas y18objetos. Respaldo de83tablas,
1.067.374bytes de archivo PostgreSQL y5.797.970bytes de archivos Storage. Hashes y
lectura completa del archivo comprobados; ninguna tabla cambió durante su captura.
Este respaldo contiene las barreras temporales; la estructura y configuración
originales para recuperarlas se conservan por separado, no deben sustituirse por
los valores deshabilitados del nuevo snapshot.

Hay5cuentas confirmadas previamente como pruebas y **1cuenta P01 potencialmente
externa**, cuya participación no está confirmada. Sus únicas dependencias de negocio
son su perfil personal; no tiene membresías ni reservas. Las4barberías corresponden
a la selección previamente confirmada. No se eliminó ninguna cuenta, dato ni archivo.

Identificación y propuesta solo en el respaldo privado actual:
DECISION-CUENTA-EXTERNA-PRIVADA.md. Localizador ignorado:
`.artifacts/026-production/p010-backup-location.private.json`.

## Decisión consolidada y aviso propuesto

- Si el responsable reconoce P01 como propia de pruebas, confirmarlo para incorporar
  su identificador a la selección bajo mantenimiento.
- Si es externa o no puede confirmarse, conservarla hasta aprobar un aviso previo,
  destinatario, canal de respuesta y momento de eliminación. Se propone24horas de
  margen para contactar; es una propuesta operativa, no una obligación legal afirmada.
- Borrador privado: explicar el reinicio previo al lanzamiento, los datos afectados,
  la posibilidad de volver a registrarse y cómo contactar al responsable. No pedir
  contraseñas ni pagos ni enviar enlaces de recuperación como aviso.
- **No se envió ningún correo ni se inició un plazo.** No eliminar automáticamente
  una cuenta por ser reciente ni publicar su correo/identificadores.

Los accesos existentes bastaron: no se necesita intervención en Dashboard ni ampliar
permisos. La intervención pendiente es únicamente confirmar finalidad o aprobar la
propuesta de aviso/eliminación para P01.

## Continuación y reapertura segura

1. Resolver P01 antes de fijar la selección final. Mantener la barrera mientras tanto.
2. Reutilizar el respaldo estable y ensayar la selección actualizada. No ejecutar el
   SQL antiguo limitado a5usuarios ni retirar las barreras para facilitarlo.
3. Ejecutar limpieza autorizada, incluida la excepción transaccional de exactamente
   tres triggers de autoridad ya ensayada; restaurarlos y cotejar estructura antes
   del commit. Eliminar objetos y usuarios mediante sus APIs soportadas.
4. Acreditar cero usuarios, perfiles, negocio, referencias y archivos; conservar las
   36migraciones, categorías/enums esenciales, esquema, RLS, permisos y buckets.
5. Retirar únicamente los44triggers y la función temporal de mantenimiento;
   verificar igualdad exacta con la huella original antes del commit.
6. Restaurar el cron original único cada5min y el despliegue Pages previo aprobado
   d4f9a48 mediante rollback de Pages. No reconstruir el frontend ni modificar CI/CD.
7. Restaurar al final los tres interruptores originales de Auth; comprobar Google,
   correo y URL pública mediante lecturas, sin generar cuentas de prueba nuevas.
   Las altas posteriores a la reapertura son usuarios nuevos legítimos: no volver
   a aplicar una limpieza global a esos datos.

Los scripts operativos privados tienen una guarda de reapertura: requieren un
resultado de limpieza verificado de esta ventana, con todos los recuentos en cero.
No se ejecutó ninguna reapertura. La ventana continúa hasta resolver este bloqueo.

**No revocar aún los tokens administrativos temporales Cloudflare/Supabase:** se
necesitan para restaurar cron, Pages y Auth. Revocarlos solo después de reabrir y
verificar; conservar Pages CD y Secrets operativos.

[Estado sanitizado](../../docs/evaluacion/evidencias/026-produccion-web/P010-mantenimiento.json) ·
[Auth/cron/HTTP verificados](../../docs/evaluacion/evidencias/026-produccion-web/P010-mantenimiento-verificacion.json) ·
[Procedimiento de limpieza](P010-LIMPIEZA.md) · [Aceptación manual preservada](P010-ACEPTACION.md).
