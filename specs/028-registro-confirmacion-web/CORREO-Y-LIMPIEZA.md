# 028 — Correo y conservación de datos

## Decisión vigente — limpieza cancelada

01/12/2026: el responsable CANCELÓ toda limpieza global/selectiva. Conservar
todas las cuentas, perfiles, invitaciones, sesiones, registros y archivos existentes.
No invalidar enlaces ni reenviar correos a la docente. Los apartados de propuesta
inferiores son antecedentes SIN autorización vigente: no ejecutarlos.

## Correo preparado, todavía no aplicado

- Plantilla: [confirmation.html](../../supabase/templates/confirmation.html).
- Manifest: [confirmation-email.json](../../config/auth/confirmation-email.json).
- Nombre remitente BARBEXA; misma dirección no-reply@auth.barbexastyle.online.
- Asunto «Confirma tu cuenta de BARBEXA», español, CTA «Confirmar mi cuenta».
- URL exclusivamente `{{ .ConfirmationURL }}`; PKCE y confirmación obligatoria.
- No tracking, JavaScript, datos personales, claves ni nuevas dependencias.

La plantilla es una entrega local para aceptación. El contenedor activo sigue con
su configuración anterior: no se reinició ni se modificó SMTP. En una etapa
posterior autorizada se aplicarán únicamente nombre remitente, asunto y plantilla
de confirmación; conservar host/puerto/credenciales, recovery, invitaciones, Google,
Site URL y allowlist. Verificar un envío real solo a una cuenta controlada, jamás
a la docente. El manifest no es un archivo aceptado directamente por la API:
`content_path` debe leerse y traducirse al campo de contenido del proveedor.

## Otro navegador o dispositivo

PKCE vincula la sesión al verificador local del navegador de origen. No exportarlo,
incluirlo en el correo o sustituirlo por un token privilegiado. La verificación
del correo puede completarse en Auth aunque el intercambio del código no pueda
establecer una sesión en ese navegador. En ese caso se ofrece login normal; Auth
debe confirmar la identidad y el estado del correo antes de crear el perfil.
Si el correo aún no está confirmado, volver al enlace/navegador de origen.

Se comprobó este caso con Auth local real: intercambio sin verificador rechazado,
login con contraseña posterior permitido y perfil propio creado automáticamente.
No acredita dispositivos reales, Google real ni envío SMTP externo.

## Cuenta docente: estado al corte, sin intervención

Consulta exacta el 01/12/2026, con email proporcionado privadamente por el responsable.
Detalles identificables cifrados mediante DPAPI fuera de Git. Se comprobó:

- Cuenta pendiente de confirmación; sin inicio de sesión ni sesiones activas.
- Una identidad Auth y un registro de token de un solo uso. Esto no prueba que el
  enlace siga vigente: no se abrió ni consumió y no se declara su caducidad exacta.
- Cero perfiles, membresías, reservas o dependencias por FK a Auth/perfiles en los
  esquemas auth/public/private/storage examinados. No sustituye el inventario final
  ni comprueba referencias que carezcan de FK.
- Sin correos nuevos, confirmación, invalidación de enlace ni eliminación.
- PAT de auditoría devolvió 401; se reutilizó la credencial PostgreSQL existente con
  TLS verify-full y transacción/default_transaction_read_only. No se ampliaron permisos.

## Propuesta posterior, no ejecutada

Tras aceptación local, publicación y prueba pública controlada: renovar inventario
privado y confirmar que la cuenta sigue siendo la misma y de prueba. Revisar
referencias directas/indirectas y Storage sin FK, preservar usuarios legítimos,
respaldar y ensayar eliminación selectiva. Reutilizar la metodología de P010,
**nunca su selección global ni sus excepciones de triggers** si no son necesarias.

Solicitar autorización específica antes de borrar. Para una cuenta Auth pendiente
sin dependencias, usar la API administrativa oficial de eliminación después del
respaldo y ensayo; verificar retirada de identidad y tokens sin abrir o consumir
el enlace en nombre de la titular. No realizar UPDATE manual de tokens ni enviar
otro correo para invalidar el anterior. Si cambió su estado o aparecen datos
legítimos, detener la selección y revisarla. Este bloque no habilita la limpieza.

Fuentes: [PKCE](https://supabase.com/docs/guides/auth/sessions/pkce-flow),
[plantillas](https://supabase.com/docs/guides/auth/auth-email-templates).
