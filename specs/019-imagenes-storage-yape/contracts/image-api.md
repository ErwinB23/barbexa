# Contratos de imágenes y Yape — 019

Diseño de API y puertos; no amplía todavía OpenAPI generado ni despliega funciones.
Servidor previsto: `/functions/v1/image-command`, JWT obligatorio y CORS de origen
local autorizado. Respuestas de control JSON; lectura PNG como excepción explícita.

## Puertos propios

| Puerto                                    | Responsabilidad                                                                                       |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `ImageSelectionGateway` cliente           | Seleccionar bytes/handle propio y metadatos, cancelar; adapta Web/Android sin File/URI en núcleo      |
| `ImageTransferGateway` cliente            | Preparar, subir y consultar intención; expone IDs/estados propios, no buckets/SDK                     |
| `YapeImageGateway` de reservas            | Leer configuración, guardar borrador+qrChange, consultar QR de una reserva; inyectado por composición |
| `ImageObjectGateway` servidor             | Poner/leer/borrar bytes conocidos, HEAD/hash para reintentos; proveedor sustituible                   |
| `ImageValidationGateway` servidor         | Decodificar y devolver PNG validado, dimensiones, bytes y hashes reales                               |
| `ImageLifecycleGateway` servidor          | Claims, estados, leases, idempotencia y trabajos de limpieza                                          |
| `YapeImagePersistenceGateway` servidor    | Autorizar/cargar contexto y publicar configuración+vínculo por revisión, con SQL atómico              |
| `Clock` / `IdGenerator` / `ContentDigest` | Tiempo, identificadores y huellas sustituibles, sin globals externos en núcleo                        |

Puertos de cada módulo se declaran allí y se conectan mediante composición/entrada
Edge, respetando los checkers que prohíben imports entre features. No duplicar
reglas care: el adaptador de persistencia delega en las funciones vigentes.

## Comandos de control

Todos son POST JSON, claves cerradas, máximo16KiB. UUID válidos y revisión decimal
no negativa. Campos desconocidos, URLs o localizadores aportados se rechazan.

| action                    | Entrada específica                                                        | Resultado                                                                              |
| ------------------------- | ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `get-yape-configuration`  | barbershopId                                                              | datos vigentes, revision, qr: ausente/ready, descriptor propio, capacidad              |
| `prepare-upload`          | barbershopId, requestId, expectedRevision, proposedSettings, declaredFile | uploadId, expiresAt, límites y descriptor de transferencia solo para adaptador         |
| `save-yape-configuration` | barbershopId, requestId, expectedRevision, settings, qrChange             | configuración+referencia confirmadas y revision; 200 con replay idempotente            |
| `get-upload-state`        | uploadId                                                                  | estado propio y resultado conocido, sin rutas ni datos ajenos                          |
| `get-operation-state`     | barbershopId, requestId                                                   | recibo propio o pending/not-found autorizado; sirve también a keep/remove sin uploadId |
| `cancel-upload`           | uploadId, requestId                                                       | cancelación idempotente o resultado ya confirmado; nunca deshace un commit             |

`settings`: noShowToleranceMin y yapeInstructions nullable conforme a configure actual.
`declaredFile`: MIME permitido y tamaño declarado; orientan la subida, no validan
el contenido. `qrChange`: keep; replace con uploadId; remove con confirmación.
Estos son valores de una unión cerrada, no tres banderas simultáneas.
Una sustitución exige texto de pago no vacío; el texto debe ser el de la intención
y de la configuración a publicar. Mantener un QR con texto modificado se rechaza.

No admitir userId, role, assetReady, paymentStatus, importe, código de pago,
storageUrl, bucket ni objectKey como autoridad del comando. No hay base64 de imagen
dentro del comando: el archivo usa el adaptador de transferencia a staging.

## Lectura de bytes

POST `read-yape-qr` con exactamente un contexto:

- `context=administration`, barbershopId: exige operations vigente.
- `context=reservation`, reservationId: deriva barbería, pago, permisos e instrucciones
  en servidor; no acepta barbershopId ni instrucciones enviados como prueba de acceso.

200: `image/png`, bytes validados, `Cache-Control: no-store`, `X-Content-Type-Options:
nosniff` y revisión expuesta por CORS. 204: solo para actor autorizado sin QR aplicable;
`X-Image-State` distingue absent, instructions-changed o not-payable.
Una reserva/imagen ajena no recibe esos detalles: 404 uniforme sin revelar existencia.
No entregar rutas, URLs firmadas o JWT en respuesta/query. Cada lectura nueva reautoriza.
Web crea/revoca objectURL temporal; Android adapta bytes a caché temporal privada.

## Transferencia Storage

El descriptor de preparación contiene los datos de proveedor solo en DTO/infraestructura.
Validar proyecto y prefijo exactos antes de enviar el JWT; prohibir redirecciones.
Una sola subida INSERT, `upsert:false`, sin reintentar ciegamente tras timeout.
Si el resultado es incierto, consultar intención/finalizar; el servidor verifica objeto
y digest. Rutas UUID no reutilizables después de expire/cancel/reject.
Intentar SELECT, UPDATE, DELETE, upsert o signed URL con JWT usuario debe fallar.

## Errores y reconciliación

| HTTP / código propio                                | Recuperación                                                                   |
| --------------------------------------------------- | ------------------------------------------------------------------------------ |
| 400 INVALID_INPUT / INVALID_IMAGE                   | Explicar campo/archivo; conservar guardado anterior                            |
| 401 UNAUTHENTICATED                                 | Retirar previas, reautenticar; no reutilizar tokens de otra cuenta             |
| 403 FORBIDDEN                                       | Gestión no autorizada, sin modificar referencia                                |
| 404 NOT_AVAILABLE                                   | Recurso ajeno/inexistente, respuesta uniforme                                  |
| 409 REVISION_CONFLICT / IDEMPOTENCY_CONFLICT        | Consultar estado vigente; no sobrescribir ni cambiar requestId automáticamente |
| 410 UPLOAD_EXPIRED                                  | Preparar otra intención tras reconciliar; la anterior no publica               |
| 413 IMAGE_TOO_LARGE                                 | Corregir archivo; no degradar QR automáticamente                               |
| 415 UNSUPPORTED_IMAGE                               | Seleccionar PNG/JPEG/WebP estático real                                        |
| 422 IMAGE_LIMITS_EXCEEDED / PAYMENT_CONTEXT_CHANGED | Imagen fuera de límites o QR no válido para el borrador; sustituir/retirar     |
| 503 STORAGE_UNAVAILABLE / VALIDATION_UNAVAILABLE    | Reintento controlado de misma operación; consultar estado ante incertidumbre   |

El recibo de todos los saves es transaccional y cubre keep/remove sin intención;
su consulta/replay no exige la revisión vieja todavía vigente ni resucita el QR.
Cada commit con cambio solo de imagen avanza revisión; replay/no-op no la avanza.
Guardar solo es éxito tras commit. requestId y error seguro en logs; no bytes,
URLs de objeto, instrucciones privadas, JWT ni códigos de Yape. El limpiador
registra identificadores internos y resultado, no borra evidencia de fallos.

## Mantenimiento local

Acción de mantenimiento separada del actor usuario, con credencial privada validada
en servidor; no exponerla al SDK cliente. Operador fija 127.0.0.1:54421 y proyecto,
rechaza destinos Cloud/otros puertos y limita lote20. Una ejecución reclama lease,
revalida referencias y procesa trabajos propios. `--once` y `--watch` son opciones
del operador, no endpoints Node. Su futuro despliegue productivo queda fuera de019 local.

## Compatibilidad

No cambiar CareView, reporte de tres dígitos ni confirmación/recepción de pagos
para transportar bytes. Integrar por puerto/slot en la composición existente.
Sin nueva capacidad, conservar flujo de texto y mostrar estado no disponible,
sin fingir persistencia del QR. Añadir el contrato a OpenAPI durante implementación,
con Swagger interactivo aún deshabilitado; no generar documentación API ahora.
