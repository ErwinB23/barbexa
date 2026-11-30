# 019 — implementación local del QR de Yape

29/11/2026. Estado funcional Web comprobado, con aceptación global de019 todavía
parcial por Android y los casos pendientes enumerados en tasks.md. No es un
despliegue Cloud ni modifica la evidencia acreditada del Sprint2.

## Compatibilidad y recursos

El [ensayo inicial](decoder-compatibilidad.md) y la [medición nativa](decoder-worker-20261129.md)
permanecen separados. El adaptador de producto se volvió a medir tras integrar
la inspección de dimensiones, orientación y comparación de píxeles:

| Entrada del adaptador real | Base worker | Pico observado heap + external | CPU nativa | Pared |
| --- | ---: | ---: | ---: | ---: |
| PNG 2.048 × 2.048 | 11,53 MiB | 109,99 MiB | 581 ms | 1.282,12 ms |
| PNG ruido 4.197.700 bytes, 2.048 × 2.048 | 11,53 MiB | 145,21 MiB | 518 ms | 1.003,15 ms |

Máximo conservador observado incluyendo malloc: 145,50 MiB. Muestreo cada25ms,
eventos Shutdown correlacionados por UUID, EarlyDrop y exceeded=false. Es un pico
observado, no una medición continua. Límites intactos: worker256MiB/2.000msCPU,
contenedor de ensayo384MiB. Sin reducir resolución, sin Base64 ni copias RGBA
adicionales. El digest de píxeles vive en una función separada para liberar su
vista antes de codificar PNG; la copia de bytes PNG sí conserva su propiedad.

El ensayo adicional conservó un fallo de montaje y un OOM del contenedor antes
del ajuste; no se contabilizan como aprobados ni se suman al conjunto válido.
Las dos mediciones finales usan una copia con hashes iguales a los seis archivos
del adaptador y su núcleo. No acreditan concurrencia ilimitada ni rendimiento Cloud.
El decodificador mantiene serialización por lease global y los presupuestos nativos.

Crudo nuevo: `.artifacts/019-images/decoder/product-measure/verified-result.json`.
El JSON nativo y sus eventos se conservan junto a los intentos anteriores.

### Confirmación del adaptador final

Después de añadir la regresión de JPEG con adjuntos, se midió de nuevo la
versión exacta del producto, verificando igualdad de hashes de seis archivos
con la copia ensayada. Resultado independiente conservado en
`.artifacts/019-images/decoder/product-measure/final-dd43cf7c-76db-4291-af1d-582ed751b853/verified-result.json`:

| Caso final | Base | Pico observado | CPU nativa | Pared |
| --- | ---: | ---: | ---: | ---: |
| Máximo de píxeles | 11,53 MiB | 109,99 MiB | 795 ms | 2.083,02 ms |
| Ruido, entrada4,2MB | 11,53 MiB | 145,21 MiB | 1.022 ms | 2.070,06 ms |

Máximo conservador heap+external+malloc:166,86MiB. Ambos Shutdown EarlyDrop,
exceeded=false, worker256MiB/2.000msCPU y contenedor384MiB, sin cambios.
La pared incluye espera/competencia del host y **no es CPU**; no se oculta que
superó2s de pared ni se compara ese tiempo contra un criterio diferente.
Windows había reservado el puerto temporal54982: el intento bloqueado se
conservó y Docker asignó otro puerto exclusivamente en127.0.0.1; no se cambiaron
puertos de Supabase ni políticas de red del producto.

El guard estructural de JPEG rechaza bytes después del EOI real, incluido
un EOI falso añadido; la imagen se sigue decodificando completamente después.
La prueba pasó de fallo reproducido a9/9 casos válidos/negativos aprobados.

## Persistencia y autorización reales

Habitual `app-barberia-002-local`, API54421/PostgreSQL54422: **28 migraciones**.
Las26 anteriores no se editaron. CLI3.1.0, destino local predeterminado verificado
y dry-run sin `--remote`, Vault ni seed.

- `20261129054423_image_assets_yape_qr`: cinco tablas privadas, RLS/ACL, dos
  buckets privados y RPC de servicio; trigger compatible con care_settings.
- `20261129062703_image_validation_lease_recovery`: corrección aditiva de un
  fallo confirmado por inyección de lease vencida; fence y clave nuevos al
  recuperar, retención de lease al cancelar y protección GC del worker activo.

Ambas se ensayaron primero en una restauración PostgreSQL17 aislada, sin red ni
puertos y con384MiB de límite agregado; los casos SQL hacen rollback. El respaldo
previo existente conservó sus119 hashes. No se hizo db reset ni se eliminaron volúmenes.

`image-staging` permite únicamente INSERT para la intención propia vigente y
autoridad actual; sin upsert, SELECT, UPDATE, DELETE ni signedURL. `image-assets`
solo admite acceso del servidor. JWT e identidad se verifican con Auth real;
PostgreSQL revalida membresía, tenant, estado, revisión e instrucciones exactas.
Ningún campo userId/role/bucket/path enviado como autoridad es aceptado.

El commit publica la referencia después de validar/guardar/verificar el PNG.
Todas las operaciones, incluso keep/remove, tienen recibo idempotente. Un fallo
de lectura, decoder, PUT, verificación o commit conserva el vínculo anterior.
El validador vencido no publica y el candidato viejo queda registrado para GC.

## Verificaciones ejecutadas

| Comprobación | Resultado y alcance |
| --- | --- |
| Decoder real Deno | 9 casos: PNG/JPEG/WebP, máximo de píxeles, truncado, animado, formato ajeno, tamaño inválido y JPEG con adjunto |
| HTTP/Auth/Storage reales | 11 comprobaciones: guardar, leer PNG privado, sustituir, retirar, replay, bytes falsos y accesos denegados |
| Seguridad adicional | 11 comprobaciones: JWT, GET/POST/PUT/DELETE directos, signedURL, RPC privilegiada, mantenimiento, CAS y revocación |
| Carrera CAS A/B | Dos administradores autorizados: respuestas409/200, un único ganador, QR vigente conservado |
| Instrucciones históricas y recibos | 30 aserciones adicionales en restauración con rollback: texto exacto/notas/espacios, todos los estados de atención/pago, efectivo/cancelación y replay keep/remove |
| Leases | Recuperación con nuevo fence/clave; publicación vieja rechazada; cancelación no libera un decoder todavía activo |
| Limpieza | Dos ejecutores concurrentes y segundo ciclo, cero fallos finales, objeto vigente conservado |
| Tombstone | DELETE de clave ausente, reaparición controlada y reborrado real, QR vigente intacto |
| Recuperación Web | Respuesta perdida tras commit recuperada sin otra escritura; subida ausente rechazada y nuevo guardado explícito, sin PUT automático |
| Fronteras | Cuatro fixtures positivos/negativos de imágenes en los checkers existentes, sin excepciones de núcleo |

Los errores NoSuchKey del Storage1.88.0 llevan HTTP400 con statusCode404,
error=not_found y code=NoSuchKey. Solo esa combinación y HTTP404 se consideran
DELETE idempotente. Permisos403 y otros errores siguen fallando y conservan
backoff1/5/15/60min e intervención tras cinco fallos; no se ocultan.

Datos anteriores comparados contra la restauración:14 usuarios,13 perfiles,
9 barberías,15 membresías y42 reservas originales, más care, pagos y propiedad,
preservados. En Auth se separan last_sign_in_at/updated_at de los logins reales
autorizados. Se añadió una barbería sintética019, cargas/objetos y una membresía
secundaria de prueba retenida inactiva. No se borraron fixtures anteriores.

Los adapters del núcleo se probaron con dobles de memoria y con el recorrido
real por separado. Esto acredita independencia del núcleo y acceso a Storage;
no equivale a certificar otro proveedor comercial de imágenes ni Android.

## Operación y mantenimiento

La función `image-command` se habilitó solo en Edge habitual, con sus límites
originales y CORS localhost:8081. El router no admite Deno.env.set; ese intento
se restauró y se sustituyó el contenedor de forma reversible con variables de
arranque. El anterior queda detenido como
`supabase_edge_runtime_app-barberia-002-local_019_before`; volúmenes intactos.
El despliegue Cloud no se tocó y el flag de019 allí sigue ausente.

El operador no es una API Node de negocio: invoca Edge/SQL con una credencial
privada local, destino fijo y lotes20. Para recoger candidatos/retiradas y
vigilar tombstones de subidas tardías, debe mantenerse activo:

```powershell
node scripts/image-cleanup-local.mjs --watch
```

Una pasada: `node scripts/image-cleanup-local.mjs --once`. Cada5min, gracias de
5/10min y revisión de tombstones cada60min. No se configuró un servicio del SO,
cron Cloud ni ejecución de pago. La credencial del operador permanece ignorada
en `.artifacts/019-images/runtime/runtime.env.private`; no copiarla al cliente.

Para revertir Edge, conservar el router respaldado y el contenedor anterior;
inspeccionar primero nombre, red y montaje antes de reemplazar. **No** revertir
las migraciones eliminando tablas/objetos: los archivos ya guardados requieren
conservar referencias y cola. El rollback de base es una operación separada que
solo corresponde ante un fallo real, no una limpieza rutinaria.

## Evidencia y límites pendientes

Crudos privados bajo `.artifacts/019-images/`: `integration/result.json`,
`security/877a7a31-0bc6-465b-a49f-26cd59bbe4f0/result.json`,
`maintenance/443624ee-bf87-4510-b59b-ddb50d7cca55/result.json`, `integrity-result.json`,
`schema/` y `web/`. No publicar sesiones, credenciales, snapshots de contenedores
ni logs de navegador sin revisar. Los informes y captura de esta carpeta son
proyecciones nuevas sin credenciales.

Web también acreditó sustitución, retirada y lectura de pago de cliente mediante
una reserva nueva sintética creada por el motor real (importe1500céntimos, Yape
pendiente), sin modificar las42 originales. Otra cuenta recibe404 uniforme.
El conflicto de instrucciones mantiene borrador y ofrece retirada/sustitución
explícitas. Véanse identificadores de intentos en [web.md](web.md).

Comparación tras las recuperaciones/limpieza adicionales:
`.artifacts/019-images/integrity/07bfc84d-d6f6-41ea-90b0-f760c04d7550/result.json`,
las42 reservas originales y las diez tablas críticas conservadas; una sola
reserva019 adicional, creada por el motor real. La restauración original tenía
un lanzador de un solo uso que ejecutaba initdb al arrancar; su reinicio rechazó
el directorio existente sin alterarlo. Se abrió el mismo volumen clonado con
PostgreSQL en default_transaction_read_only, sin red, sin initdb ni otra copia,
se verificó integridad y se dejó detenido. Ningún volumen se eliminó.

Evidencias adicionales: `context-matrix/5bb2dca6-5383-4d6d-838a-897551d42378/`
(30 aserciones SQL, rollback) y `tombstone/90504b05-01d3-4f81-b59f-aaddbd8da1cf/`
(dos ciclos de limpieza). La llegada física tardía se simuló con una subida de
prueba privilegiada; se aceleraron exclusivamente expires_at/not_before de esa
nueva intención sintética, sin cambiar los plazos ni las migraciones del producto.
La primera pasada procesó13 claves registradas ya vencidas y la segunda una;
cero fallos y objeto/revisión/digest vigentes conservados. No hubo barrido de buckets.

Pendientes: recorrido Android real/perfil autorizado; cruces GC/finalize/retirada,
otras inyecciones de fallos y sustitución parametrizada de adaptadores si se
pretende cerrar todas las tareas de019. No declarar esos casos
ejecutados solo por tener SQL o dobles. Fotografías, galería, favoritos y mapas
siguen fuera de esta implementación.
