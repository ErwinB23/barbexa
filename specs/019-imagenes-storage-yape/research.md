# Investigación y decisiones — 019

Fecha: 28/11/2026, America/Lima. Investigación documental/de código; sin instalaciones,
decodificación experimental, SQL, creación de buckets ni operaciones sobre servicios.

## R01 — Una especificación transversal con un primer uso concreto

**Decisión**: 019 realiza el pendiente de QR de017 y crea puertos reutilizables.
**Motivo**: 006 no especifica foto; 013 la excluye de su entrega y014 mantiene
imágenes reales pendientes. Copiar sus funcionalidades o reabrir lo aceptado sería incorrecto.
**Alternativa descartada**: marcar fotos/galerías como realizadas por tener un bucket.
Fuentes y relación detallada: [reconciliacion.md](reconciliacion.md).

## R02 — Plataforma y dependencias verificadas

| Dependencia                        | Estado leído                            | Uso decidido                                              |
| ---------------------------------- | --------------------------------------- | --------------------------------------------------------- |
| expo                               | 58.0.25 en package.json                 | Mantener SDK y versión                                    |
| @supabase/supabase-js / storage-js | 2.119.0                                 | Reutilizar, sin segundo SDK                               |
| expo-document-picker               | SDK58 recomienda ~58.0.5; no instalado  | Selección original del QR Android sin edición fotográfica |
| expo-image-picker                  | SDK58 recomienda ~58.0.10; no instalado | Selección de fotografías futura                           |
| expo-file-system                   | SDK58 recomienda ~58.0.13; no instalado | Lectura y caché temporal Android                          |
| expo-image-manipulator             | SDK58 recomienda ~58.0.16; no instalado | Solo política de fotografías posterior                    |
| @imagemagick/magick-wasm           | Candidato upstream 0.0.46; no instalado | Ensayo de decodificación Edge antes de adoptarlo          |

Verificados package.json y `node_modules/expo/bundledNativeModules.json`, más docs
[DocumentPicker SDK58](https://docs.expo.dev/versions/v58.0.0/sdk/document-picker/),
[ImagePicker SDK58](https://docs.expo.dev/versions/v58.0.0/sdk/imagepicker/),
[FileSystem SDK58](https://docs.expo.dev/versions/v58.0.0/sdk/filesystem/),
[ImageManipulator SDK58](https://docs.expo.dev/versions/v58.0.0/sdk/imagemanipulator/).
Antes de instalar durante implementación, volver a contrastar la tabla SDK y usar
`npx.cmd --no-install expo install expo-document-picker expo-file-system`; no instalar
image-picker/manipulator por anticipado ni cambiar de SDK para resolver el QR.
Para QR se elige selección de archivo original y copia a caché con
copyToCacheDirectory:true, sin recorte ni recompresión en el selector. El adaptador
lee bytes y elimina esa copia temporal al terminar. La selección fotográfica se
reserva para su propósito futuro; no usar sus opciones de calidad para degradar QR.

El SDK documenta ArrayBuffer para React Native y diferencias con Blob/File/FormData:
[upload](https://supabase.com/docs/reference/javascript/storage-from-upload).
Adaptadores traducen formatos de plataforma; el núcleo recibe contratos propios y bytes.

## R03 — Decoder y normalización sin pérdida

**Decisión**: ensayar magick-wasm fijado, no Sharp ni una librería remota flotante.
Supabase publica [ejemplo Edge con magick-wasm](https://supabase.com/docs/guides/functions/examples/image-manipulation)
y el autor mantiene [package.json/versionado](https://github.com/dlemstra/magick-wasm/blob/main/package.json).
La versión propuesta debe verificarse otra vez y fijarse por integridad del paquete al obtenerla.

**Gate de adopción**: licencia y procedencia; artefactos JS/WASM mínimos y hashes;
carga como recursos locales de infraestructura; tipos/lint/checker y Deno sin npm
ni imports remotos en ejecución; compatibilidad del despliegue/bundle y memoria/CPU.
El deno.json actual usa `--no-npm --no-remote`, `nodeModulesDir:none`, sin lock.
No cambiar esas restricciones ni excluir archivos de los checkers para ocultar una incompatibilidad.
Si el ensayo falla, detener y presentar una alternativa antes de implementar SQL/producto.

**Validación**: no basta magic bytes. Comprobar cabecera/dimensiones antes de expandir,
forzar coder de formato permitido, decodificación completa, exactamente un frame y
límites de recursos, sin delegates, URLs o rutas de archivo recibidos del usuario.
Canonizar PNG sin pérdida, sin resampling/crop; quitar metadatos y comparar píxeles
orientados antes/después. QR sintético conocido debe seguir siendo legible.

Límites iniciales: 5 MiB y 4.194.304 píxeles; permitir lado hasta4.096 para admitir
una imagen alta sin permitir una matriz4096². Mínimo128 por lado. Salida PNG también
≤5 MiB. Una imagen que no cumpla se rechaza, no se degrada con compresión JPEG.
No se detecta ni certifica un receptor bancario por decodificar una imagen.

**Alternativas**: conservar bytes originales facilita preservar QR pero conserva
metadatos/contenido adjunto; mera firma/MIME no valida una imagen. La canonización
sin pérdida elimina ese material sin recortar ni reducir el QR. Compresión con
pérdida y editor fotográfico no corresponden a este propósito.

## R04 — Buckets privados y descarga mediada

**Decisión**: staging privado y activos privados; subir con JWT e intención/RLS;
leer PNG por Edge, sin SELECT directo a Storage para usuarios finales.
La [documentación de acceso](https://supabase.com/docs/guides/storage/security/access-control)
distingue permisos de upload y upsert. Upsert requiere privilegios que esta propuesta no concede.
Las [descargas](https://supabase.com/docs/guides/storage/serving/downloads) firmadas
son capacidades temporales y no garantizan revocación inmediata de una autorización.

Evitar signed URLs y signed uploads. No depender del helper de operación de Storage
cuya disponibilidad en v1.88 no se ha ensayado. El servicio revalida acceso en cada
lectura y no utiliza un bucket público para un dato privado de pago.
Una descarga autorizada puede copiarse: no prometer borrar los bytes del dispositivo ajeno.

**Transporte**: `src/features/authentication/infrastructure/project-transport.ts`
excluye Storage deliberadamente. Crear transporte de subida separado y acotado
al proyecto/prefijo esperado, sin redirects; conservar el transporte Auth actual.

## R05 — Inmutabilidad, publicación y fallos parciales

**Decisión**: rutas UUID del servidor, INSERT de un solo uso sin UPDATE/DELETE
cliente, validación server-side y publicación por CAS/revisión. La referencia solo
apunta al activo validado; nunca al archivo de preparación.
**Motivo**: Storage y PostgreSQL no comparten transacción. Los archivos candidatos
de un commit fallido requieren compensación persistente, no solo try/finally.
**Alternativas descartadas**: sobrescribir una ruta estable, borrar antes de cambiar
la referencia o asumir que revertir SQL revierte también una subida.

El commit registra resultado idempotente y limpieza del anterior dentro de SQL.
Los locks/leases evitan que un limpiador borre un archivo que una finalización
todavía puede publicar. Un objeto deleting ya no puede vincularse.

## R06 — Coherencia histórica aprobada

La decisión del responsable de 28/11 permite el QR vigente solo con instrucciones
exactas coincidentes. No normalizar espacios/notas ni inferir titular/teléfono.
El servidor calcula el digest; mantiene íntegro el snapshot de booking_care.
Esto evita ampliar ConfirmarReserva y permite usar citas existentes compatibles.
Alternativa considerada: snapshot de QR en cada reserva nueva; no seleccionada.

Guardar datos y QR debe ser coordinado. El INSERT posicional de care_settings en
`20261124193549_client_yape_payment_report.sql` impide añadir columnas sin revisar
escritores. Asociación separada y trigger de compatibilidad evitan ese cambio y
desvinculan un QR cuando un escritor antiguo cambia las instrucciones.

## R07 — Arquitectura, calidad y alcance de prueba

Los checkers de cliente/servidor prohíben imports entre features. No crear una
dependencia circular reservas↔imágenes: composición conecta puertos y mapea DTOs.
Dominio/aplicación no conocen Supabase, DOM, HTTP, File, Blob, Deno ni módulos Node.
EQ08 se demuestra con los componentes reales y sus dobles, no solo con tipos declarados.
EQ02 cubre imágenes QR adicionales; reseñas y demás condiciones originales siguen pendientes.
No editar el informe histórico del Sprint 2 para atribuirle resultados nuevos.

## Registro del flujo Spec Kit

- Numeración secuencial siguiente:019; templates locales resueltos y setup-plan ejecutado.
- Sin `.specify/extensions.yml`: no hay hooks before/after que despachar.
- `.specify/feature.json` apunta a019 como estado local ignorado; checkout real main conservado.
- La investigación de compatibilidad/trazabilidad se delegó conforme a speckit-plan,
  solo lectura y sin operaciones sobre servicios; se consolidan sus resultados aquí.
- No se ejecutó ninguna instalación ni experimento de decodificación en esta fase.
