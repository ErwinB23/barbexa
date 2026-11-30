# 020 — Fotografía personal de perfil Web

29/11/2026. Implementación técnica Web local terminada; aceptación visual pendiente
del responsable. Migración local20261129173426 aplicada tras respaldo y ensayo.
Depende del cierre de los riesgos Web importantes de019. Extiende006-perfil-personal;
no reemplaza el perfil profesional ni crea otro sistema de almacenamiento.

## Alcance

**Ampliación aprobada29/11/2026**: fotografía única de la cuenta compartida entre
Mi cuenta, Mi espacio profesional y el perfil profesional visible a clientes.
Solo titular edita; lectura ajena únicamente por contexto de barbería/profesional
visible según catálogo vigente. No hay consulta por userId, foto profesional
independiente ni bucket público. Esta decisión sustituye la restricción anterior
de no visualizar en perfil comercial, sin incluir fotos/galerías de barbería.
La RPC nueva solo devuelve metadata al servidor autorizado, que entrega bytes
privados con no-store; no amplía permisos de gestión. Mismo vínculo y archivo.

Cada cuenta autenticada podrá seleccionar, previsualizar, guardar, sustituir y
retirar su propia fotografía desde Mi perfil. La imagen persistirá tras recargar
y se reflejará en el avatar personal. Aplicable a cliente, trabajador y propietario
como identidad personal; ser administrador no concede acceso a fotos de otros.

Solo Web. Android, fotografía pública profesional, portada y galería de barbería
quedan fuera. El titular conserva gestión exclusiva y lectura propia. La ampliación
aprobada permite además lectura autenticada contextual del profesional visible,
sin acceso genérico por cuenta. No se añade fotografía a reservas ni otros catálogos.

## Requisitos y aceptación

- F01: identidad del token verificada; el servidor determina el propietario.
  Sustituir/borrar siempre limitado al titular. Leer fotos ajenas requiere el
  contexto profesional visible aprobado; sustituir identificadores no lo elude.
- F02: PNG/JPEG/WebP estáticos, entrada hasta5MiB y4.194.304píxeles como límite
  inicial reutilizado de019. Validación real en servidor; no confiar en MIME/extensión.
- F03: orientar y retirar metadatos. A diferencia del QR, permitir reducción y
  compresión fotográfica. Definir y medir tamaño/resolución de salida en el plan
  antes de implementar; no trasladar automáticamente la política sin pérdida del QR.
- F04: referencias persistentes en PostgreSQL y archivo privado en Storage.
  Nunca guardar el archivo/Base64 en el registro de perfil.
- F05: mantener la foto vigente hasta confirmar sustitución; retirar referencia
  antes de limpiar el objeto. Reutilizar recibos/revisión y limpieza de019 donde
  corresponda; conservar incertidumbre ante respuesta perdida, sin éxito ficticio.
- F06: conservar nombre/teléfono, sesión, membresías y QR de Yape. Sin foto,
  mantener el avatar actual de iniciales; conservar identidad visual.
- F07: descartar respuestas y previas al cambiar de cuenta. Estados de carga,
  error y recuperación textuales. Aceptación manual a cargo del responsable.

## Reutilización y límites

Reutilizar Storage, selección Web, transporte, decoder y puertos ya existentes.
El código019 admite hoy exclusivamente yape-qr y requiere barbería; no basta
renombrar un propósito o asignar al usuario una barbería ficticia. El plan debe
resolver el ámbito personal con cambios mínimos y restricciones explícitas,
sin abrir acceso público ni permisos cruzados y sin alterar la autorización QR.
No instalar paquetes ni crear otro servicio de almacenamiento por anticipado.

## Verificación necesaria

Unitarias: política de foto, independencia del núcleo, respuesta tardía y fallos.
Integración local: titular A permitido/B denegado, persistencia, reemplazo/retiro,
archivo inválido, recuperación y aislamiento respecto del QR. Fixtures nuevos
identificados y respaldo antes de cualquier migración; no modificar datos originales.
Comprobación manual: seleccionar/guardar/recargar/sustituir/retirar y avatar de
iniciales restaurado. No Playwright ni preparación Android.

## Siguiente dependencia

Plan y tareas ejecutados: salida WebP calidad80, caja512×512 sin ampliar y máximo
512KiB; reuso del decoder validado y de ambos buckets/cola/recibos. El perfil y
avatar personal Web consumen la fotografía privada. No se implementaron fotos
profesionales ni comerciales; ver tasks.md para resultados y aceptación manual.
