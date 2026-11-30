# Modelo y ciclo de vida — 019

Diseño, sin SQL aplicado. Una migración nueva, generada por CLI al implementar,
creará la capacidad. No editar las26 migraciones previas ni archivos del proveedor Storage.

## Entidades privadas propuestas

| Entidad                      | Campos e invariantes principales                                                                                                                                                                                                                                  |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `private.image_uploads`      | UUID, actor, barbershop_id, purpose=yape-qr, requestId, fingerprint de solicitud, revisión esperada, digest del texto propuesto tras normalización heredada, claves servidor, estado, expires_at, lease_owner/lease_until y claim_token, error seguro y resultado |
| `private.image_assets`       | UUID, barbershop_id, purpose=yape-qr, creador, upload_id, claim_token, bucket/clave del intento, SHA-256 real de entrada/salida, MIME real/canónico, bytes, dimensiones, estado, fechas; único por upload_id+claim_token y como máximo un ready por intención     |
| `private.shop_yape_qr`       | barbershop_id PK, asset_id nullable, instructions_sha256 nullable, revisión bigint≥0, actor/fecha de actualización; FK compuesta al activo de la misma barbería                                                                                                   |
| `private.image_cleanup_jobs` | UUID, upload_id/asset_id conocido, clave registrada, motivo, not_before, intentos, estado, lease y error seguro; único por objeto/operación pendiente                                                                                                             |
| `private.image_operations`   | UUID/requestId, actor, tenant, acción, fingerprint completo de settings/qrChange/revisión, estado y recibo JSON; clave única actor+tenant+acción+requestId; cubre keep/remove sin intención                                                                       |

`purpose` acepta solo yape-qr inicialmente. Campos proveedor bucket/clave viven
en persistencia/adaptadores, no en los contratos del núcleo. FKs a perfiles y
barberías impiden objetos sin identidad/contexto válido. No aceptar una ruta del cliente.
Vínculo con asset null implica digest null; asset presente exige ready, mismo tenant,
propósito y digest vinculado a instrucciones no vacías. Revision JSON se transporta
como cadena decimal para evitar pérdida de precisión de bigint.

Imagen canónica: PNG, 1..5.242.880 bytes; lados128..4.096; producto≤4.194.304;
un frame, SHA-256 de64 hex. Validación de límites y coherencia por CHECK donde
corresponda y transacción privilegiada para invariantes entre filas.
No vincular FK a storage.objects ni escribir sus metadatos directamente:
el adaptador utiliza Storage API para crear/borrar archivos.

## Buckets y claves

| Bucket privado  | MIME/límite         | Escrituras                                                                                      | Lecturas                                                           |
| --------------- | ------------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `image-staging` | PNG/JPEG/WebP; 5MiB | Usuario con INSERT RLS exacto para intención propia vigente y autorización actual; upsert=false | Solo adaptador servidor                                            |
| `image-assets`  | PNG; 5MiB           | Solo adaptador servidor para candidato validado, sin sobrescritura                              | Solo adaptador servidor, que entrega bytes por Edge tras autorizar |

Claves generadas: tenant/UUID de intención para staging; tenant/UUID de activo.png
para canónico. No incluir nombre original, correo, celular, código de pago o JWT.
Un usuario normal carece de SELECT/UPDATE/DELETE, emisión de signed URLs y listados.
Las credenciales privilegiadas quedan solo en servidor/operador privado.

## Estados e idempotencia

```text
Intención: prepared → validating → committed
                       ↘ rejected
prepared → expired/cancelled
validating con lease vencida → reclaim verificable o rejected

Activo: candidate → ready → retired → deleting → deleted
candidate sin commit → deleting → deleted
fallo de DELETE → trabajo pendiente/failed, sin resucitar referencia
```

Identidad idempotente: actor+tenant+operación+requestId; un recibo image_operations
se guarda junto al commit para todos los saves, incluidos keep/remove sin upload.
El mismo contenido retorna el recibo antes de comparar revisión obsoleta;
otra huella da conflicto. Consultar por requestId no exige uploadId. El permiso
vigente sigue siendo obligatorio; consultar un recibo no resucita un activo retirado.
Validación registra el hash real y la clave canónica; repetir después de upload
sin respuesta verifica objeto/hash, no lo sobrescribe ni crea otro activo publicado.
Tras commit, consultar estado de intención funciona aunque la revisión actual ya
sea posterior, sin volver a aplicar el cambio ni restaurar una imagen retirada.

Lease de validación120s con claim_token nuevo por reclaim; intención10min sin
renovación por lectura. Toda transición y commit exige fence/token, lease vigente,
revisión y estado. GC tiene su lease propia y no reclama validaciones activas.
Un worker vencido no publica. Antes de PUT se registra la clave única de ese intento;
una subida tardía deja candidato huérfano, nunca la referencia activa.

## Configuración e instrucciones históricas

Conservar `private.care_settings` y `private.booking_care` sin nuevas columnas.
El wrapper de commit compara la revisión inicial y delega configure existente
antes de asociar el activo. El trigger AFTER INSERT OR UPDATE de care_settings incrementa revisión ante
cambio real e invalida cualquier vínculo de instrucciones distintas, incluyendo
llamadas antiguas. Publicar/sustituir/retirar solo QR también avanza la revisión
bajo lock. Replay/no-op no avanzan; no asumir incremento exactamente1.

Huella: SHA-256 de bytes UTF-8 del texto realmente guardado, sin trim, normalización
Unicode, extracción de celular ni omisión de notas. Conservar btrim del escritor
heredado al guardar: ambos operandos de comparación son textos ya persistidos,
no el borrador sin guardar. El cliente no suministra la
huella autorizante. La igualdad del digest se respalda por la igualdad exacta de
textos en la comprobación SQL para no tratar una huella como permiso por sí misma.

Lectura de reserva: mismo tenant del activo y snapshot exacto, Yape actual habilitado,
reserva confirmada, pago pendiente, asistencia no cancelada/no-show y acceso care
vigente. La administración con operations puede previsualizar su QR sin reserva.
Si cambia cualquier condición, devolver estado sin QR o denegación uniforme según
el actor; no reescribir el snapshot ni asignar al cliente una imagen histórica inexistente.

## Autorización y RLS

- RLS y revoke por defecto en tablas nuevas; sin acceso directo a metadatos privados.
- Funciones de usuario validan auth.uid/identidad verificada; privilegios explícitos,
  search_path vacío y EXECUTE restringido. No confiar en user_metadata ni tenant del cuerpo.
- Gestión: reutilizar autoridad operations de pagos, propietario/admin secundario
  activo conforme al backend actual. Un barbero sin administración no escribe QR.
- Lectura de pago: dueño de reserva o personal autorizado por care del tenant;
  barbero no asignado y administrador-A/barbero-B no heredan administración enB.
- INSERT Storage valida intención, actor, tenant, propósito, estado prepared y TTL;
  una ruta con UUID de otro tenant no basta. No dar permisos de upsert.
- Mantenimiento: identidad operativa separada y autenticada en Edge; jamás un JWT
  de usuario, una clave cliente pública o un parámetro role=service_role.

## Consistencia y recuperación

No hay transacción Storage/SQL. Publicación SQL presupone objeto validado inmutable
y comprobado. Fallos antes del commit mantienen la referencia anterior; fallos
después se reconcilian por requestId. No borrar archivos activos como compensación.

Cada desvinculación encola limpieza dentro del commit. El limpiador marca deleting
solo tras revalidar referencias/leases. Fallos quedan en cola; lote20, cadencia5min,
gracia10min para abandonados/candidatos y5min para retirados; backoff1/5/15/60min.
Tras cinco fallos se registra intervención, con reintento explícito y sin descartar el trabajo.
No seleccionar objetos mediante un listado global ni realizar eliminaciones por prefijo.
Conservar tombstones de claves conocidas con revalidación cada 60 min para borrar
subidas tardías incluso después de un404 previo; no descartar registros por falta
de respuesta del worker. Un objeto que reaparece sigue sin ser publicable.

## Extensiones posteriores

Avatar personal: propietario de identidad, independiente de membresías. Fotografía
profesional: perfil y permisos contextuales. Portada/galería: administración del tenant
y visibilidad comercial explícita. No implementar esas referencias/políticas ahora.
Un propósito nuevo exige ampliar el registro de referencias y su protección GC;
un propósito desconocido nunca se considera seguro para borrar o publicar.
