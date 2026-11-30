# 019 — Grupo de seguridad Web, 29/11/2026

Nueva prioridad expresa: solo Web, Android aplazado y aceptación manual a cargo
del responsable. Confirmados por él guardar/recargar/sustituir QR.

Comando ejecutado: `node tests/integration/image-assets/context-matrix.local.mjs
--execute=isolated-restore-019 web-safety`. Aprobado, rollback confirmado. Clon
PostgreSQL sin red ni puertos, detenido al terminar; habitual sin cambios.
Crudo privado: `.artifacts/019-images/web-safety/66af7252-246f-4b92-b858-ec50d6bf788e/`.

Casos: lectura de propietario y profesional asignado; denegación de profesional
no asignado y de gestión por rol barbero; administrador autorizado para preparar,
revocado antes de publicar rechazado y QR previo intacto. Limpieza no reclama QR
vigente ni candidato con lease activa. Retirada anterior a finalización impide
resucitar la referencia mediante una revisión antigua.

Son intercalados SQL en límites de operación, no una nueva carrera HTTP paralela.
La carrera CAS HTTP200/409 y recuperación de transporte anteriores se conservan.
Publicación usa metadata sintética de prueba; validación de imagen real ya cubierta
por el decoder y la integración anterior. No se atribuye otro upload real a este SQL.

Transporte Node3/3, lint/formato del operador y diff sin errores. No se modificó
código funcional ni migraciones: las garantías existentes superaron estos casos.
Sin repetición de check general, Playwright, k6 ni aceptación manual por el agente.

Pendiente del responsable: retirar QR, recargar y confirmar ausencia; volver a
guardarlo y consultar una reserva propia Yape pendiente con instrucciones exactas.
No pagar con el QR sintético. Combinaciones avanzadas/adaptadores y Android quedan
diferidos explícitamente; no se presentan como aprobados ni bloquean esta etapa Web.
