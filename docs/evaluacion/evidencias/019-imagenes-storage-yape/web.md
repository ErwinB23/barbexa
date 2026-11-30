# 019 — aceptación Web dirigida

29/11/2026. Playwright1.62.1/Chromium existente; viewport1440×1000, contexts
efímeros y cuenta sintética local existente. No se repitió EQ09 ni se contactó Cloud.

## Resultados reales

- Cuenta sintética → selector → barbería exclusiva019 → Pagos y reglas.
- Editar titular/número, seleccionar PNG QR sintético y guardar: HTTP200, qr=ready.
- Recargar y reabrir editor: PNG recuperado del backend, naturalWidth>0.
- Segunda sesión independiente: el mismo QR se recupera sin otro guardado.
- Cambiar borrador y seleccionar archivo: campos conservados; Cancelar descarta
  el borrador. La regresión detectó un remontaje de renderLayout y quedó corregida
  con un límite de componente estable, sin desactivar reglas de React.
- Sustituir con JPEG, guardar, retirar con confirmación y recargar: retirado.
  Se restauró después el PNG sintético mediante la misma UI.
- Una reserva nueva, creada por la API real para el cliente sintético, muestra
  el QR en Mis reservas → Consultar atención y pago. No se pulsó Confirmar pago.
- Cambiar instrucciones manteniendo el QR devuelve409, conserva el borrador y
  ofrece explícitamente sustituir o retirar antes de guardar. Se canceló ese
  borrador sin modificar instrucciones históricas ni confirmar el cambio.
- Alt de imagen, labels de campos, estado textual de carga/guardado y confirmación
  de retirada presentes. No se declara una auditoría WCAG integral por ello.

![QR sintético recuperado del backend en una segunda sesión](qr-web-persistido.png)

El contenido del QR es `BARBEXA-SYNTHETIC-QR-019-NOT-A-PAYMENT`. Número y titular
son ficticios. No se efectuó transferencia monetaria ni se acreditó titularidad Yape.

## Ejecución y custodia

Runner explícito: `tests/e2e/image-assets/run-local.cjs`. Requiere Metro local,
las cuentas/fixtures privadas019 y Playwright preparado bajo .artifacts; no es CI
automática ni una orden para recrear fixtures aprobados. Modos de solo lectura:

```powershell
node tests/e2e/image-assets/run-local.cjs --execute=local-synthetic-019 --second-session-read-only
node tests/e2e/image-assets/run-local.cjs --execute=local-synthetic-019 --draft-retention-read-only
```

Durante el ensayo había un proceso ajeno a esta tarea en8081; se conservó.
Metro propio8085 se sirvió mediante routing exclusivo del navegador, manteniendo
el origen autorizado localhost:8081 y API127.0.0.1:54421. Las respuestas del backend
fueron reales. Destinos externos bloqueados, sin alteración de allowlists del producto.
Se concedió al contexto efímero el permiso local-network-access para ese origen,
según la API de Playwright, sin desactivar la seguridad del navegador.

Intentos de montaje, selector y permiso del arnés se conservan privados y no
se computan como aprobados. La mera salida de login oculto no se consideró
sesión lista; se esperó navegación y respuesta de negocio.

Evidencias privadas:

- Guardar/recargar: `web/attempt-cbe196d1-87a9-4eb0-9adf-807a37d5d749/result.json`.
- Segunda sesión: `web/attempt-e9cb0764-47a8-44e6-aef8-df71d10059c1/result.json`.
- Borrador/cancelación: `web/attempt-0edb26a0-0132-497f-b32a-8715d339ca48/result.json`.
- Sustitución/retirada: `web/attempt-293bf4d9-5ff0-41ec-8ffb-11b3ea3528bc/result.json`.
- Cliente: `web/attempt-3bb93c7e-778e-43e3-a8c2-94e384dcc17e/result.json`.
- Instrucciones incompatibles: `web/attempt-dba3c811-aba3-4aec-a27c-0604ef5fb951/result.json`.
- Respuesta perdida después del commit: `web/attempt-22ed9a41-505c-434a-888b-7fa06f65cf21/result.json`.
- Subida interrumpida y recuperación: `web/attempt-d58901ca-0774-40d8-b348-ea378abf68ef/result.json`.

Rutas relativas a `.artifacts/019-images/`. El último runner cerró su sesión
Auth con204. Las capturas anteriores completas, logs y almacenamiento privado
no forman parte de este informe público.

Sustitución, retirada y lectura del cliente están acreditadas por UI y HTTP real;
la matriz histórica adicional usa SQL en restauración con rollback. Falta la
aceptación Android y los casos detallados de fallos/GC indicados en tasks.md;
**019 no se cierra globalmente** con estos resultados.

## Recuperación ante fallos de transporte

Se añadieron dos modos explícitos al mismo operador, sin reutilizar aprobaciones:

```powershell
node tests/e2e/image-assets/run-local.cjs --execute=local-synthetic-019 --lost-commit-response
node tests/e2e/image-assets/run-local.cjs --execute=local-synthetic-019 --missing-upload-recovery
```

En el primero, Playwright deja terminar el guardado real (HTTP200) y corta solo su
respuesta al navegador. La aplicación recupera el recibo autorizado: una subida,
un save, una consulta de estado; QR presente tras recargar. No se simula éxito.

En el segundo se corta el primer POST de staging antes de transferirlo. No se
repite automáticamente. El usuario pulsa «Reintentar guardado pendiente»; el
servidor registra la intención rechazada y el cliente ofrece un nuevo guardado
explícito del archivo conservado. La segunda subida funciona y el QR se recupera
tras recargar: dos intentos de subida, dos saves y dos consultas de estado.
Durante el fallo se conserva el QR anterior; no se confirma ningún pago.

El primer ensayo de respuesta perdida utilizó el bundle anterior porque el Metro
temporal estaba en modo CI sin vigilancia. Se conservó como no aprobado y se
recargó únicamente Metro8085. Otro ensayo corrigió el selector del runner para
usar el botón real de reintento. Ninguno se presenta como evidencia de aprobación.
