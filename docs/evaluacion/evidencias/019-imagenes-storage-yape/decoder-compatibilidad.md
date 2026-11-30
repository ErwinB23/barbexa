# 019 — Ensayo de compatibilidad del decodificador

Fecha de continuidad: 28/11/2026, America/Lima. Base Git: main/7628631 con
documentación019 y cambios locales previos sin commit. No es aceptación funcional.

## Resultado

**T002 bloqueada antes de migraciones: presupuesto de memoria sin acreditar.**
El ensayo del contenedor Edge mostró261,9MiB para el caso máximo; el plan exige
≤256MiB. La cifra incluye runtime y decodificador, no es memoria por isolate ni
un máximo medido. No permite atribuir todo el consumo al paquete ni demostrar
que la función de producto necesitará exactamente esa cantidad.

No se elevaron los256MiB aprobados ni se redujeron tamaño/dimensiones para aprobar.
El contenedor temporal tenía un límite384MiB para observar el consumo sin OOM;
ese límite de diagnóstico no representa un nuevo presupuesto aceptado del producto.

| Comprobación real | Resultado |
|---|---|
| @imagemagick/magick-wasm | Versión0.0.46, Apache-2.0, SHA-512 del tarball coincide con registro oficial |
| Deno Windows | 2.9.8, sin npm/remote, bytes WASM locales |
| Edge real de ensayo | v1.78.1, compatible Deno2.1.4, V8 11.6 |
| PNG sintético256×256 | Decodificación/canonización/relectura con píxeles iguales |
| PNG sintético2048×2048 | 4.194.304píxeles, entrada42.409bytes, salidaPNG4.066bytes; píxeles iguales |
| Duración Edge del caso máximo | 1.220,98ms de pared, incluyendo inicialización/validación del harness; CPU no medida por separado |
| Memoria observada Docker | 261,9MiB del contenedor, pico desconocido; superior al presupuesto256MiB |
| OOM | No observado |
| Acceso a Cloud/datos reales | Ninguno; contenedor sin red ni puertos y fixtures sintéticos |

La prueba no certifica la lectura de un QR, un destinatario ni una transferencia.
Se generó además un QR sintético con texto explícitamente no monetario, pero no
se acreditó todavía su lectura completa antes/después ni JPEG/WebP/animaciones.

## Diagnóstico del ensayo

- El límite de área interno de ImageMagick es exclusivo. Para admitir el máximo
  inclusivo4.194.304píxeles se utilizó el umbral interno4.194.305, conservando el
  límite de aceptación del producto. El valor anterior forzaba el camino de caché
  en disco, prohibido por la política, y producía CacheResourcesExhausted.
- El límite de recursos list-length controla cachés/listas internas, no solo los
  frames de entrada. Se permitió un máximo interno4 y se comprobó por separado
  que la imagen de prueba tenía exactamente un frame. El producto sigue prohibiendo animaciones.
- Edge no ofrece Deno.memoryUsage; se usó Docker para no inventar memoria de isolate.
- El compilador Edge cambia import.meta.url a su ubicación virtual. El ensayo
  cargó los bytes WASM desde un montaje local explícito; no utilizó npm ni red.
- Las correcciones de instrumentación y política son del harness experimental;
  no se incorporó un adaptador ni se debilitó una comprobación del producto.

## Pruebas automatizadas

Comando dirigido que utiliza la evidencia privada local ya preparada:

```powershell
node --test tests/integration/image-assets/decoder-compatibility.test.mjs
```

Resultado: **4pruebas,3aprobadas,1fallida,0omitidas**, exit1. Aprueban integridad
del paquete, ejecución Deno sin imports remotos con PNG y matriz visual conservada
en Edge; falla explícitamente el presupuesto de memoria. No se integra este ensayo
dependiente de artefactos operativos en el runner general ni en GitHub Actions.
No se ejecutaron regresiones de producto porque aún no se modificó producto alguno.

## Custodia y entorno

- `.artifacts/019-images/preflight.json`:26migraciones,14usuarios,13perfiles,
  9barberías,42reservas,15membresías y Storage sin buckets/archivos al comenzar.
- Respaldo existente:119hashes originales comprobados; sin respaldo redundante.
- `.artifacts/019-images/decoder/compatibility-result.json`: resultado sanitizado.
- Misma carpeta: probe.mjs, fixtures sintéticos, paquetes fijados y logs/muestras Edge.
- Contenedor `barbexa-019-decoder-probe-7d3b2eea`: detenido y retirado tras comprobar
  su etiqueta, ausencia de red/puertos y ausencia de volúmenes. No se retiró ningún
  contenedor o volumen anterior ni se operó el laboratorio k6.
- Paquetes descargados exclusivamente para ensayo, con ignore-scripts; package.json
  y package-lock.json permanecen iguales. No se instalaron dependencias del producto.

## Continuación mínima propuesta

Revisar la asignación/vida de los buffers del adaptador y definir instrumentación
que distinga el overhead fijo de Edge del consumo de la operación, midiendo el
pico bajo una definición explícita y reproducible de los256MiB. Repetir únicamente
el ensayo del componente, conservando los límites de imagen. No afirmar una
incompatibilidad definitiva del paquete por una muestra agregada de contenedor.

Después de acreditar memoria/CPU/empaquetado, completar formatos inválidos y QR
legible; solo entonces pasar aT003 y fundamentos/migración. No modificar SQL,
crear buckets ni integrar una ruta incompleta para sortear este gate.
