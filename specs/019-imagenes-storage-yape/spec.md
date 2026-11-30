# Feature Specification: Imágenes reutilizables y QR de Yape persistente

**Feature**: `019-imagenes-storage-yape` · **Checkout**: `main`, sin rama nueva.
**Created**: 2026-11-28, America/Lima.
**Status**: QR Web implementado y verificado; cierre Web dirigido en curso.
**Cambio autorizado 29/11/2026**: exclusivamente Web. Android se aplaza, sin
implementar/configurar/probar componentes nativos. Aceptación manual a cargo del
responsable, quien confirmó guardar/recargar/sustituir. Las exigencias Android
originales se conservan como alcance futuro, no como bloqueo de esta entrega Web.
No repetir campañas visuales. Pruebas automáticas de reglas/integración por riesgo.
**Input**: infraestructura de imágenes segura y sustituible; primera entrega: seleccionar,
previsualizar, guardar, sustituir, retirar y consultar el QR de Yape del establecimiento.

## User Scenarios & Testing _(mandatory)_

### User Story 1 — Guardar el QR de mi barbería (Priority: P1)

Como administrador autorizado quiero guardar la configuración de Yape con su imagen
para que siga disponible tras recargar o iniciar sesión desde otro dispositivo.

**Why this priority**: resuelve la vista previa temporal existente.
**Independent Test**: administrador A guarda un QR; una sesión independiente obtiene
la misma configuración y archivo sin depender de la memoria del primer navegador.

**Acceptance Scenarios**:

1. **Given** administrador vigente de A, **When** selecciona PNG/JPEG/WebP válido,
   **Then** obtiene una vista previa diferenciada del contenido ya guardado.
2. **Given** borrador válido, **When** guarda, **Then** datos de pago y referencia
   se publican juntos después de validar la imagen; solo entonces se anuncia éxito.
3. **Given** configuración guardada, **When** recarga o cambia de dispositivo,
   **Then** obtiene el archivo persistido sin volver a seleccionarlo.
4. **Given** contenido inválido o fuera de los límites, **When** intenta guardarlo,
   **Then** recibe una explicación y conserva la configuración anterior.
5. **Given** pierde permisos o cambia de sesión/tenant durante la carga, **When**
   intenta publicar, **Then** no se confirma la referencia ni aparece éxito.

### User Story 2 — Consultar el QR correcto al pagar (Priority: P1)

Como cliente quiero consultar el QR desde la atención y pago de mi reserva,
sin mezclarlo con un destinatario distinto de las condiciones históricas.

**Why this priority**: guardar el archivo no basta si el cliente no puede utilizarlo.
**Independent Test**: propietario de una cita Yape pendiente consulta el QR;
otro cliente y otro tenant no obtienen sus bytes manipulando identificadores.

**Acceptance Scenarios**:

1. **Given** reserva propia confirmada con Yape pendiente e instrucciones iguales
   a las asociadas al QR vigente, **When** consulta, **Then** ve el QR real.
2. **Given** instrucciones históricas distintas, **When** consulta, **Then**
   conserva el texto histórico, oculta el QR y explica la diferencia.
3. **Given** cita anterior a esta entrega con instrucciones idénticas, **When**
   consulta, **Then** también ve el QR vigente, sin reescribir su reserva.
4. **Given** efectivo, cancelación, inasistencia o pago recibido/reembolsado,
   **When** consulta, **Then** no se ofrece QR para realizar un nuevo pago.
5. **Given** visualiza el QR, **When** vuelve al pago, **Then** importe y estado
   no cambian: tres dígitos siguen siendo aviso y la recepción continúa siendo manual.

### User Story 3 — Sustituir o retirar sin perder el estado correcto (Priority: P1)

Como administrador quiero sustituir o retirar el QR sin enlaces rotos,
sobrescrituras entre administradores ni falso éxito ante fallos.

**Why this priority**: archivo y referencia se guardan en sistemas distintos.
**Independent Test**: fallos antes/después de publicar y sustituciones concurrentes
dejan una única referencia válida y conservan las reservas anteriores.

**Acceptance Scenarios**:

1. **Given** QR anterior, **When** falla la sustitución antes de publicar,
   **Then** se conserva el anterior y se permite reintentar el borrador.
2. **Given** dos ediciones de la misma revisión, **When** ambas guardan,
   **Then** una publica y la otra recibe conflicto; no elimina el archivo ganador.
3. **Given** respuesta perdida, **When** consulta/reintenta la misma operación,
   **Then** recupera su resultado sin duplicar referencias ni archivos publicados.
4. **Given** QR vigente, **When** confirma retirarlo, **Then** deja de ofrecerse
   a nuevas lecturas y una limpieza recuperable retira después el archivo sin referencia.
5. **Given** cambia las instrucciones conservando un QR anterior, **When** guarda,
   **Then** debe sustituirlo o confirmar guardado sin QR; no se reasocia automáticamente.

### User Story 4 — Reutilizar la capacidad sin depender del proveedor (Priority: P2)

Como desarrollador quiero sustituir almacenamiento y probar reglas sin interfaz,
red o base real, conservando los permisos de cada futuro uso de imágenes.

**Why this priority**: prepara fotografías sin duplicar lógica ni abrir permisos futuros.
**Independent Test**: mismos casos de uso y pruebas con adaptadores de prueba;
la integración real se verifica por separado.

**Acceptance Scenarios**:

1. **Given** casos de uso, **When** cambia el adaptador por un doble,
   **Then** reglas y resultados no requieren cambios.
2. **Given** carga abandonada o borrado fallido, **When** se reconcilia,
   **Then** se procesa únicamente material identificado por esta capacidad,
   sin borrar objetos activos ni datos anteriores.
3. **Given** Web y Android, **When** se completa el recorrido,
   **Then** comparten reglas y estados accesibles; Web por sí sola no acredita Android.

### Edge Cases

- MIME/extensión falsificados, truncamiento, SVG/GIF/HEIC, PNG/WebP animado,
  exceso de píxeles, contenido adjunto y metadatos privados.
- Carga A/finalización B, permiso revocado, sobrescritura/borrado directo,
  cambio de sesión con respuesta tardía o objeto de preparación aún no validado.
- Doble pulsación, respuesta perdida tras commit, lease/intención vencida,
  limpieza concurrente y conflicto entre retirada y sustitución.
- Cambios de notas/espacios en instrucciones históricas; backend anterior,
  ausencia de QR, archivo perdido y fallo de presentación.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: Gestionar el QR solo con facultad vigente de configurar pagos de esa
  barbería; ser barbero o administrador de otro establecimiento no la concede.
- **FR-002**: Seleccionar/previsualizar sin publicar ni reemplazar la imagen guardada.
- **FR-003**: Aceptar solo imágenes estáticas PNG/JPEG/WebP, de 1 a 5.242.880 bytes,
  lados de 128 a 4.096 píxeles y máximo 4.194.304 píxeles totales; comprobar contenido
  completo, no solo nombre, firma inicial o tipo declarado.
- **FR-004**: Preservar la matriz visual del QR, sin recorte, cambio de tamaño ni
  compresión con pérdida; retirar metadatos ajenos y comprobar legibilidad.
- **FR-005**: Publicar juntos configuración y referencia después de validar el
  archivo; persistirlos independientemente del navegador/dispositivo.
- **FR-006**: Revalidar identidad, permiso, contexto y revisión al publicar,
  sustituir/retirar; el cliente no determina propiedad, rutas ni estado validado.
- **FR-007**: Mostrar el QR vigente solo con coincidencia exacta entre instrucciones
  asociadas e históricas, sin modificar citas anteriores. Cliente dueño y personal
  con lectura de atención autorizada se limitan a su reserva confirmada, Yape
  pendiente y sin cancelación/inasistencia; administración conserva vista propia.
- **FR-008**: Ante instrucciones diferentes, QR ausente o estado no pagable,
  conservar el detalle histórico y explicar la ausencia sin inventar reemplazo.
- **FR-009**: Mantener confirmación de reservas, importe, código de tres dígitos,
  recepción manual, reembolso y permisos existentes; un QR no confirma ningún pago.
- **FR-010**: Comparar revisión esperada e identificar reintentos; una respuesta
  perdida permite consultar el resultado sin volver a publicar a ciegas.
- **FR-011**: Conservar el QR anterior hasta publicar el nuevo; retirar primero
  la referencia y borrar después, comprobando que ningún vínculo activo lo necesita.
- **FR-012**: Expirar cargas abandonadas y recuperar borrados fallidos con trabajo
  identificado, reintentable y acotado; no barrer ni eliminar archivos ajenos.
- **FR-013**: Denegar acceso no autorizado por comandos y por acceso directo a
  archivos; no ofrecer enlaces públicos permanentes ni credenciales privadas.
- **FR-014**: Estados accesibles de selección, carga, validación, guardado, vacío,
  conflicto, error y recuperación; descartar previas/respuestas de contextos anteriores.
- **FR-015**: Conservar identidad visual y tarjeta compacta; distinguir borrador
  de persistido, sin presentar como guardado un archivo solo seleccionado o subido.
- **FR-016**: Separar reglas/casos de uso de proveedor, transporte, plataforma y
  procesamiento; permitir futuros usos sin concederles acceso por anticipado.
- **FR-017**: Mantener compatibilidad con pagos y backends sin esta capacidad;
  explicar ausencia y conservar la operación de texto anterior.
- **FR-018**: Implementar y verificar Web en esta etapa por instrucción expresa
  del responsable del29/11/2026. Android aplazado; no declararlo implementado ni
  aceptado. Esta decisión reemplaza temporalmente el gate conjunto original.
- **FR-019**: Reservar fotos personales/profesionales, portada y galería para
  entregas posteriores; prever compresión por propósito sin aplicarla al QR.

### Key Entities

- **Imagen**: archivo validado, identidad, propósito, contexto, dimensiones y estado.
- **Intención**: autorización temporal para un archivo y una operación identificada.
- **Vínculo QR Yape**: imagen vigente, barbería, instrucciones asociadas y revisión.
- **Trabajo de limpieza**: objeto conocido, motivo, estado y próximos intentos.
- **Resultado de operación**: identidad, estado y recibo para recuperar un guardado
  cuya respuesta no llegó, incluso cuando no hubo una carga nueva.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: El 100 % de recorridos definidos de guardar, recargar, segunda sesión,
  sustituir y retirar conserva el archivo/configuración correctos.
- **SC-002**: El 100 % de intentos ajenos A/B se rechaza sin bytes privados ni
  cambios; las consultas comerciales legítimas existentes siguen disponibles.
- **SC-003**: Todo archivo del conjunto inválido se rechaza; los QR válidos
  conservan dimensiones, matriz visual y lectura después del procesamiento sin pérdida.
- **SC-004**: Fallos/concurrencia no dejan referencias a archivos sin validar,
  no pierden el QR anterior antes del commit ni borran el archivo ganador.
- **SC-005**: Cero reservas, pagos, instrucciones históricas u otros datos de negocio anteriores
  se alteran por las pruebas; cambios previstos de configuración/archivos se identifican.
  Auditoría y fechas de acceso Auth de las sesiones de prueba se registran como
  efectos operativos previstos, sin cambiar identidades ni credenciales.
- **SC-006**: Las cargas abandonadas de prueba se reconcilian en dos ciclos
  exitosos tras vencer, conservando todos los objetos activos.
- **SC-007**: Sustituir adaptadores no cambia reglas/casos de uso y produce cero
  dependencias prohibidas en ambos núcleos; pasan las regresiones acordadas.
- **SC-008**: Cierre de la etapa Web con pruebas técnicas pertinentes y aceptación
  manual del responsable. Android conserva aceptación futura independiente.

## Assumptions

- Decisión expresa del responsable, 28/11/2026: QR vigente solo con instrucciones
  exactamente iguales a las históricas; no crear snapshots de QR por reserva.
- Exacto incluye notas/espacios: no interpretar ni normalizar destinatarios para
  inventar equivalencias. La interfaz explica un rechazo conservador.
- Validar imagen no prueba que el código pertenezca a Yape ni a un receptor bancario;
  el administrador debe comprobarlo. No se verifica una transferencia.
- Solo entorno habitual local preparado; Cloud/k6/OAuth/Resend y evidencias Sprint 2
  no se intervienen. Los límites de imagen no modifican los EQ originales.
- La infraestructura no acredita fotografías, reseñas, mapas ni favoritos.
  Véase [reconciliacion.md](reconciliacion.md).
