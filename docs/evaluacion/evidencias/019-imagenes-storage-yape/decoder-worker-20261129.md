# T002 — medición del worker nativo de Edge Runtime

29/11/2026. Ensayo local aislado, sin Auth, Storage, datos de negocio ni Cloud.
Complementa [el intento anterior](decoder-compatibilidad.md), que se conserva íntegro.

## Método

ImageMagick WASM 0.0.46, Apache-2.0, paquete oficial con SHA-512 verificada.
Supabase Edge Runtime 1.78.1: `EdgeRuntime.userWorkers.create`, límites nativos
de 256 MiB y 2.000 ms CPU (soft y hard), sin npm ni módulos remotos.
El main worker reenvía una petición HTTP real al user worker; no se confunde
el consumo agregado Docker con el presupuesto de la función.

Se muestrea `EdgeRuntime.userWorkers.memStats()` cada 25 ms y se correlaciona
el UUID con el evento nativo Shutdown, su CPU y `mem_check_captured.exceeded`.
La base por isolate antes de inicializar WASM ronda 11,5 MiB. Los picos de
la tabla son observados, no máximos continuos garantizados por el muestreo.
También se verifica conservadoramente heap + external + malloc, sin afirmar
que malloc deba sumarse para definir la memoria efectiva de V8.

| Caso | CPU nativa | Pico observado heap + external | Resultado |
| --- | ---: | ---: | --- |
| PNG 2.048 × 2.048, 4.194.304 píxeles | 434 ms | 110,13 MiB | Matriz idéntica |
| PNG 2.048 × 2.048, ruido, entrada 4.197.700 bytes | 535 ms | 145,16 MiB | Matriz idéntica |
| QR PNG | 103 ms | 58,74 MiB | Legible, matriz idéntica |
| QR JPEG | 91 ms | 58,74 MiB | Legible, matriz idéntica |
| QR WebP | 96 ms | 58,52 MiB | Legible, matriz idéntica |
| Truncado, animado y formato no permitido | Véase JSON | Véase JSON | Rechazados |

Los ocho workers terminaron con `EarlyDrop` y sin exceder memoria. El mayor
valor conservador con malloc fue 145,45 MiB. Los QR contienen exclusivamente
`BARBEXA-SYNTHETIC-QR-019-NOT-A-PAYMENT`; su lectura no acredita titularidad Yape.

## Optimización y límites de la evidencia

Se eliminó la copia adicional de la matriz RGBA completa y se retiene su digest
en vez de conservar dos matrices durante la recodificación. No se usa Base64.
Se libera la primera imagen antes de volver a decodificar el PNG canónico.
La copia de salida sigue siendo necesaria por la propiedad del búfer nativo.
Los límites de disco/map son cero; solo PNG/JPEG/WebP y un frame de entrada.

La observación anterior de 261,9 MiB corresponde al contenedor completo,
incluidos main/event workers. No demuestra por sí sola un exceso del isolate.
Un ensayo encadenando workers fríos sí agotó el contenedor temporal de 384 MiB
(exit 137): se preserva como fallo del arnés, sin aumentar ese límite.
Los ocho casos acreditados se midieron aisladamente, con el mismo contenedor
reiniciado entre casos. Esto acredita compatibilidad del componente y no
capacidad concurrente, estabilidad indefinida ni la integración final de Storage.
La integración debe serializar validaciones mediante una lease y comprobar su
propio comportamiento; no se extrapola este resultado a fotografías o Android.

No se redujeron las dimensiones aprobadas ni se aumentaron presupuestos.
**Gate T002: aprobado en alcance de compatibilidad del componente.**

## Reproducción y custodia

- Verificación sin ejecutar de nuevo el decoder:
  `node --test tests/integration/image-assets/decoder-compatibility.test.mjs`.
- Crudo consolidado privado: `.artifacts/019-images/decoder/worker-compatibility-result.json`.
- Baselines, muestras y eventos: `.artifacts/019-images/decoder/worker-measure/`.
- Legibilidad: `qr-legibility.json`; ocho resultados y logs originales conservados.
- Estos archivos son evidencia de una operación local explícita; la prueba no
  debe incorporarse a CI suponiendo que existen artefactos privados precreados.

Dependencias de selección instaladas mediante Expo: document-picker 58.0.5 y
file-system 58.0.13, MIT, rangos iguales a bundledNativeModules del SDK instalado.
La comprobación de Android físico/adb permanece pendiente; el guard Web-only
del perfil habitual no se modifica.

El adaptador final, después del guard de JPEG con adjuntos, también se midió
con hashes de producto idénticos. CPU máxima1.022ms, pico observado145,21MiB
y valor conservador máximo166,86MiB, sin cambiar límites. La pared de los dos
casos finales rondó2,08s; no se presenta como CPU. Véase la sección de
[confirmación final](implementacion-local.md#confirmación-del-adaptador-final).
