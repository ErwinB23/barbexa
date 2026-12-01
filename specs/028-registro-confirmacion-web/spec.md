# 028 — Registro y confirmación Web sin pasos duplicados

Actualización expresa del responsable, 01/12/2026: correcciones locales aprobadas
y publicación autorizada en ambos repositorios. Toda limpieza CANCELADA; conservar
cuentas, perfiles, invitaciones, sesiones, registros y archivos. No invalidar enlaces
ni reenviar correo a la docente. Solo frontend y nombre/asunto/plantilla de
confirmación; sin cambios de infraestructura o negocio. Base 027 b85c82d,
CI/build/CD 46582546190; académico 2444e82. Registro visual actual intacto; sin Android.

## Requisitos y aceptación

- R01 Mantener confirmación obligatoria, PKCE, identidad verificada por Auth, RLS
  y autorización por servidor. Nunca autenticar desde metadata, enlaces o IDs solos.
- R02 Una pantalla BARBEXA tras el registro. Abrir el correo en el navegador de
  origen completa perfil con nombre/teléfono del alta y entra a /account; sin
  segundo formulario. Persistencia/reintento idempotente; no sobrescribir perfiles.
- R03 Metadata obtenida con getUser verificado solo aporta datos personales,
  validados igual que el formulario. Jamás concede roles, tenant o membresías.
- R04 PKCE necesita el verificador del navegador/dispositivo de origen. Si falta,
  falla o caducó el enlace: explicar y ofrecer iniciar sesión con correo/contraseña
  o Google según corresponda; sin exportar verificadores ni eludir confirmación.
- R05 Focus, visibilitychange, pageshow y reanudación conservan una confirmación
  pública estable mientras se verifica, sin bucles ni recargas. Revalidación,
  invalidación por salida/cambio de cuenta y refresh de sesiones siguen activos.
- R06 Correo español, remitente visible BARBEXA, misma dirección documentada
  no-reply@auth.barbexastyle.online, botón «Confirmar mi cuenta». Usar ConfirmationURL
  de Supabase, sin credenciales, QR, tracking de enlaces o cambio del flujo PKCE.
- R07 Regresiones focalizadas: email, callback, perfil, Google, login/logout,
  recuperación, sesión, pestañas. Aceptación visual del responsable antes de publicar;
  Google real/SMTP real no se acreditan mediante dobles de prueba.
- R08 Docente: solo lectura de cuenta/dependencias, sin confirmar, reenviar o borrar.
  No inferir su identidad de otras cuentas. La revisión previa de lectura se conserva
  como antecedente; limpieza y cualquier invalidación deliberada CANCELADAS.

## Entrega por etapas

1. Implementación/pruebas locales, plantilla preparada y recorrido para aceptación.
2. Tras aceptación/autorización: publicar y verificar recorrido real controlado.
3. Limpieza posterior CANCELADA. Ningún procedimiento de P010 autoriza borrados
   actuales; conservar también los registros identificados anteriormente como prueba.

La publicación y los tres campos de correo están autorizados. No migraciones,
modificaciones/eliminaciones de datos existentes, DNS, Worker, configuración Google,
credenciales SMTP, nuevas dependencias, k6 ni informe final. No correos a la docente.

Fuentes: [003](../003-autenticacion-navegacion/spec.md), Constitución II/III/VI/IX;
[PKCE](https://supabase.com/docs/guides/auth/sessions/pkce-flow),
[plantillas](https://supabase.com/docs/guides/auth/auth-email-templates).
