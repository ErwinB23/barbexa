# 028 — Resultado del bloque local

**Cierre vigente 01/12/2026:** correcciones locales aceptadas y publicadas en
9aed3d1414845a47ce6228308a49835322b521eb; [CI/build/CD 46592161713](https://github.com/ErwinB23/barbexa/actions/runs/46592161713) satisfactoria.
Versión pública verificada sin crear usuarios, iniciar sesiones, enviar correos,
consumir enlaces ni modificar datos existentes. Nombre/asunto/plantilla guardados
por el responsable en Supabase Dashboard; declaración identificada, sin atribuir
lectura administrativa independiente ni entrega SMTP real. Sin nuevo recorrido
completo de alta/Google/email en producción. Los contratos/regresiones y ocho
casos reales locales se conservan como evidencia diferente. Toda limpieza
CANCELADA. El informe académico de cierre conserva SHA/CI y evidencia sanitizada;
las secciones que siguen describen la etapa local/histórica.

01/12/2026. **Correcciones locales aprobadas por el responsable y publicación
autorizada. Toda limpieza global o selectiva CANCELADA.** Conservar cuentas,
perfiles, invitaciones, sesiones, registros y Storage existentes, incluidos docente
y propietario; sin invalidar enlaces ni reenviar correos. Base 027 b85c82d y CI/CD
46582546190. Resultado público/SHA en el [cierre 028](https://github.com/ErwinB23/barberia_app-arquitSoft-02-Erwin/blob/main/docs/sprint3/CIERRE-028.md).
El resto conserva el resultado de la etapa local, no una nueva ejecución.

## Correcciones y causas

1. El alta enviaba `display_name` y `phone` a Auth, pero `identityFromProvider`
   solo recuperaba el nombre de Google. Tras un retorno con recarga, los datos
   temporales del coordinator desaparecían y se solicitaba otro formulario.
   Ahora el adaptador recupera exclusivamente los datos personales del `getUser`
   verificado, los valida, los traduce al contrato propio y completa un perfil
   inexistente mediante el puerto/RPC actual. No sobrescribe un perfil existente.
2. Focus/visibility/pageshow revalidaban una confirmación pública pasando por
   `resolving`; además el propósito genérico `pending` se interpretaba como falta
   de sesión y borraba los datos temporales. Se distingue `signup`, conservado
   entre recargas, de OAuth/recuperación. El coordinator conserva la misma snapshot
   pública si sigue pendiente; revalida, deduplica y mantiene deadlines/epochs.
   Pagehide invalida trabajo/credenciales sin desmontar información pública.
   Logout, cambio de identidad y fallos de verificación siguen bloqueando acceso.
3. Presentación Web con AuthWebShell, colores/iconos BARBEXA, estados accesibles y
   cabecera de Stack oculta solo en Web. Sin segundo formulario. Tras `ready`, la
   redirección existente abre `/account`. Error o falta de verificador ofrecen login
   normal; un fallo técnico de perfil permite reintento sin repetir el alta.

Metadata es editable por el usuario: no acredita identidad, propiedad ni permisos.
Nombre/teléfono solo alimentan el perfil personal del actor autenticado. RLS,
membresías, PKCE, confirmación obligatoria, contratos y funcionalidades de negocio
se conservan. No nuevas migraciones, dependencias ni implementación Android.

## Evidencia ejecutada

Evidencia detallada local separada en `.artifacts/028-auth/`; no se versionan
sesiones, verificadores, enlaces de correo, credenciales o datos identificables.

| Verificación | Resultado / alcance |
| --- | --- |
| RED → GREEN | Reproducción de pérdida de nombre/teléfono y cambio de snapshot al recuperar foco; corrección verificada |
| Autenticación integración/presentación focalizada | 139/139, Google mediante contratos/dobles, login/logout, recovery, almacenamiento, callbacks y acceso contextual |
| Unitarias de autenticación | 76/76, incluidas nuevas regresiones de confirmación, deadline, errores, sesión y no sobrescritura |
| Presentación compartida | 243/243; incluye eventos Web de foco/visibilidad/pageshow y controles compartidos. No aceptación humana ni campaña Playwright |
| Integración real local | 8 escenarios satisfactorios descritos abajo; Auth/Edge/PostgreSQL/buzón local existentes |

Los conteos se solapan entre ejecuciones: no sumarlos como casos únicos ni declarar
nueva cobertura porcentual. Controles finales de tipos, lint, arquitectura,
formato/export se conservan en sus logs; ver `verificacion.json` para estado final.

Ensayo real: alta no confirmada → mensaje capturado solo en buzón local → enlace
real → PKCE tras reconstruir la aplicación conservando almacenamiento → perfil
propio con nombre/teléfono → callback repetido sin duplicación → restauración de
sesión → login/logout → recuperación con contraseña nueva. Segundo navegador sin
verificador rechazado; login con contraseña tras confirmar el correo creó solo
su perfil. Dos cuentas sintéticas finales retiradas; cuentas originales no
seleccionadas. No servicios iniciados/reiniciados ni correo externo.

Incidencias del ensayo, sin ocultarlas: hubo un origen LAN local del enlace que
el runner debía mapear al mismo Kong de loopback; al helper de pruebas le faltaba
el destino/contrato de recovery. La retirada inicial de un fixture con perfil
recibió 500 por FK `ON DELETE RESTRICT`, esperada; se retiró primero únicamente
su perfil sintético identificado y luego su usuario mediante Auth. Sin desactivar
triggers, relajar restricciones ni tocar datos originales. Los intentos fallidos
quedan separados del resultado final satisfactorio.

## Correo y cuenta docente

[Plantilla y revisión selectiva](CORREO-Y-LIMPIEZA.md). Nombre remitente, asunto,
contenido y CTA preparados en español, conservando dirección y ConfirmationURL.
**No se aplicó SMTP/plantilla al servicio activo ni a Cloud.** El recorrido real
local usó el buzón existente; el diseño nuevo se comprueba con su preview sin envío.

La cuenta docente exacta sigue pendiente, sin inicio de sesión, perfil ni
dependencias de negocio por FK examinadas; una identidad y un token de un solo
uso. Detalles cifrados fuera de Git. No se consumió ni invalidó el enlace, no se
confirmó o eliminó la cuenta y no se envió otro correo. Estado al corte: no prueba
la vigencia del enlace ni sustituye un inventario final antes de limpiar.

## Recorrido local aprobado y referencia reproducible

1. Abrir http://localhost:8081. Si no está iniciado, ejecutar desde la raíz
   `.\.artifacts\local-prestorage\INICIAR-WEB-LOCAL.ps1`; si 8081 ya sirve BARBEXA,
   usarlo sin iniciar otro proceso. Backend local existente, no Cloud.
2. Crear **una cuenta local propia de prueba**, con nombre y teléfono conocidos.
   No usar el correo de la docente. Debe aparecer una sola confirmación BARBEXA.
3. Alternar pestañas/ventanas, abrir el correo, minimizar/regresar y recargar:
   comprobar estabilidad. Abrir el buzón local http://localhost:54424 (no Gmail).
4. Abrir su enlace en el mismo navegador/origen `localhost:8081`: debe entrar
   automáticamente al inicio; Mi perfil conserva nombre/teléfono sin segundo
   formulario. Si el enlace muestra el host LAN del laboratorio, pertenece al
   mismo Auth local; su retorno debe ser localhost:8081. No cambiarlo a producción.
5. Cerrar/abrir sesión y recargar. Para otro navegador, el enlace no concede sesión
   sin el verificador original; usar login normal una vez confirmado el correo.
6. Revisar `.artifacts/028-auth/correo-preview.html` (enlace ficticio inerte). La
   aplicación futura del remitente/plantilla real requiere la siguiente etapa.

Google real no está configurado en el perfil local habitual por decisión previa.
Sus regresiones usan dobles, no acreditan OAuth real. Tras aceptación/autorización,
publicar y verificar email/Google/recovery reales con una cuenta controlada y sin
contactar a la docente. La limpieza posterior se canceló completamente; no ejecutar
ninguna eliminación ni invalidación. El cierre de publicación registra sus
verificaciones y límites sin presentar los dobles locales como Google/SMTP reales.
Sin informe final.
