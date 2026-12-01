# P010 — Recorrido manual de aceptación pública

**Aceptación funcional Web confirmada por el responsable el 30/11/2026.**
El responsable declara realizado el recorrido completo M01–M16 y acepta el sistema
desplegado. Es evidencia manual declarada por su ejecutor, no una ejecución del agente.
No comunicó fecha/hora exactas de cada prueba, navegadores, resoluciones ni métricas;
esos datos permanecen sin especificar. La fecha anterior corresponde al registro de
su confirmación. Las observaciones visuales previas siguen pendientes para una futura
especificación responsive/UX: no se implementaron ni se consideran resueltas.
Sitio: https://barbexastyle.online. Versión inicial del recorrido:
`d4f9a485c02f454aa002e36c2e218286d8f8e38a`.

Utilizar únicamente cuentas controladas para pruebas y datos nuevos con el prefijo
**PRUEBA-P010-20261130**. No modificar las cuentas, barberías o reservas anteriores.
Usar imágenes sin datos sensibles y un QR no financiero, identificado como prueba.
No transferir dinero: los importes y pagos registrados serán simulaciones manuales.

Preparar sesiones separadas para propietario, profesional y cliente; puede reutilizarse
una cuenta de pruebas propia cuya finalidad esté confirmada. Para Google, usar una
cuenta controlada por el responsable. Si se utiliza una identidad personal que debe
conservarse, marcarla expresamente **NO ELIMINAR** en el registro privado.

| ID | Prueba en este orden | Resultado esperado |
| --- | --- | --- |
| M01 | Registrar cliente con correo propio de pruebas y completar la confirmación que solicite la interfaz. Cerrar e iniciar sesión. | Accede al perfil correcto, sin bloqueo o bucle de carga. |
| M02 | Iniciar con Google en otra sesión; cerrar sesión y cambiar entre cuentas. | Regresa al dominio canónico; identidad correcta y sin datos/fotos de la cuenta anterior. |
| M03 | Solicitar recuperación una vez para la cuenta de correo, abrir el enlace y establecer otra contraseña. | Enlace público correcto; inicia sesión con la nueva contraseña y la anterior deja de servir. No compartir enlace ni contraseña. |
| M04 | En Mi cuenta editar datos, seleccionar/previsualizar/guardar foto, recargar, sustituir y retirar. | Persistencia; al retirar vuelven las iniciales. Si tiene perfil profesional visible, utiliza la misma foto personal. |
| M05 | Con propietario crear barbería **PRUEBA-P010-20261130**, completar contacto, dirección, políticas y medios de pago de prueba. | Contexto y facultades correctos; cambios persisten tras recargar. No editar otro establecimiento. |
| M06 | Crear servicios de prueba con precio/duración; incorporar profesional mediante invitación interna y aceptación, o activar perfil propio si corresponde. Asignar servicios y horario real disponible. | La membresía pendiente no concede acceso; profesional activo aparece con servicios y horario. Un administrador no atiende automáticamente. |
| M07 | Publicar la barbería después de completar sus requisitos. | Aparece al explorar con la información configurada; un cliente no recibe controles de administración. |
| M08 | Guardar, recargar, sustituir y retirar logotipo y foto principal; probar de nuevo con imágenes finales de prueba. Añadir y ordenar galería, recargar y retirar una imagen. | Recursos independientes, referencias correctas y orden persistente en gestión y presentación pública. |
| M09 | Guardar ubicación; explorar detalle, abrir mapa y Cómo llegar. Permitir ubicación y, en otra ocasión, denegarla. Marcar favorito, recargar/cambiar sesión y retirarlo. | Mapa/destino correctos, atribución visible y alternativa útil si se deniega ubicación; favorito persiste solo para su cuenta. |
| M10 | Cliente reserva en la barbería de prueba con efectivo. Revisar servicio, profesional, fecha/hora Lima y total; confirmar una vez y recargar Mis reservas. | Una sola cita confirmada con información correcta; aparece en agenda autorizada. Guardar su identificador en privado como **E**. |
| M11 | Reprogramar E dentro de las condiciones vigentes y consultar ambas agendas. | Una única reserva con nueva fecha/hora; el horario anterior queda liberado. El resumen refleja el cambio. |
| M12 | Crear otra reserva futura **C** y cancelarla dentro del límite mostrado. | Cancelada tanto para cliente como para personal; ya no ocupa el turno. No cambiar políticas para facilitar la prueba. |
| M13 | Guardar QR e instrucciones Yape de prueba; crear reserva **Y** y consultar atención/pago. Reportar código de tres dígitos de prueba, por ejemplo123. | QR e instrucciones corresponden a la barbería; persisten al recargar. El aviso del cliente no acredita pago. No hacer transferencia. |
| M14 | Personal autorizado registra manualmente el pago simulado de E y Y; comprobar importe/método y volver a consultar. | Un registro válido por operación, sin duplicación ni acreditación automática por el código. Identificar E/Y como pruebas para la limpieza posterior. |
| M15 | Personal autorizado inicia y finaliza atención de E/Y cuando su fecha/estado lo permitan. Cliente publica reseña de una atención completada y la edita. | Estado de atención correcto; una reseña vigente por cuenta/barbería, promedio/conteo coherentes. Una cita cancelada no habilita reseña. |
| M16 | Revisar Inicio, Explorar, detalle, Mi cuenta, reservas y gestión en escritorio y navegador móvil. En otra cuenta comprobar acceso y volver/cambiar sesión. | Sin desbordamientos, acciones legibles, foco/teclado y mensajes claros; no aparecen permisos ni recursos privados de otra cuenta. Es Web adaptable, no Android nativo. |

Para M11/M12 elegir fechas con margen suficiente respecto a las políticas. Para M15
elegir en M10/M13 turnos próximos que permitan el recorrido real: si exige esperar,
marcar ese caso pendiente; no alterar reloj, base de datos ni estados por SQL.
En cualquier fallo, detener solo el caso afectado, anotar mensaje/paso y continuar
con los casos independientes. No crear cuentas ni reservas adicionales por rutina.

## Registro y confirmación

- Marcar cada caso **Aprobado / Falló / Pendiente**, con fecha y observación breve.
- Anotar en privado IDs de cuentas/barbería/reservas y qué identidades deben
  conservarse. No subir correos, tokens, sesiones, enlaces Auth ni capturas con PII.
- Plantilla de resultados sin datos personales:
  [P010-aceptacion.csv](../../docs/evaluacion/evidencias/026-produccion-web/P010-aceptacion.csv).
- Modelo privado para delimitar la futura limpieza:
  `.artifacts/026-production/p010-registro-manual.private.json` (fuera de Git).
- Al terminar, comunicar IDs aprobados, fallidos y pendientes, navegador/escritorio
  o móvil utilizado y si todas las entidades creadas se identificaron como pruebas.
  Los identificadores reales se consultan localmente, no se necesitan en el chat.

Confirmación recibida: «Todas las funcionalidades probadas funcionan correctamente.
Acepto funcionalmente el sistema Web desplegado». Registro sanitizado:
[aceptación del responsable](../../docs/evaluacion/evidencias/026-produccion-web/P010-aceptacion-responsable.json).
Una respuesta HTTP200, CI verde o E2E local anterior no sustituye este recorrido.

Después: inventario de pruebas y dependencias, respaldo privado actualizado y
propuesta de eliminación. La eliminación exige una autorización específica posterior;
no forma parte de ejecutar esta lista ni de aceptar P010.
