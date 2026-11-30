# 024 — Reseñas y valoraciones de barberías Web

Una reseña vigente por cuenta y barbería, editable por su autor, sustentada por
una reserva propia con atención `completed` y estado confirmado. Repetir visitas
no multiplica el peso de una persona en el promedio. No reseñas de profesionales.

- R1: 1–5 estrellas enteras y comentario de 1–1000 caracteres, recortado en extremos,
  texto plano; servidor verifica identidad JWT, atención y barbería visible.
- R2: integrar en la tarjeta existente «Reseñas de clientes»: promedio real,
  cantidad, opiniones recientes paginadas, estrellas y fecha; vacío/carga/error.
- R3: autor público reducido a «Cliente» y su inicial, sin apellido, correo,
  teléfono, identidad física de cuenta ni identificadores de reservas.
- R4: edición propia, sin duplicados; revisión esperada evita sobrescribir otra
  edición. Recibo por request permite recuperar respuestas perdidas sin publicar dos veces.
- R5: borradores/retiradas no se consultan; publicadas/pausadas admiten consulta
  y reseña de un cliente atendido. Un administrador no modifica opiniones ajenas.
- R6: estado editable y accesible, errores comprensibles y éxito verificable;
  invitación discreta desde una cita atendida, sin notificaciones nuevas.

Web/local, sin Cloud, Android, OAuth, Resend, k6, Playwright, commits ni push.
No cambiar datos originales ni migraciones anteriores. La aceptación visual es manual.
