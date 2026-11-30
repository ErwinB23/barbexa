# Implementation Plan: Imágenes reutilizables y QR de Yape

**Feature**: `019-imagenes-storage-yape` · **Checkout real**: `main`, sin rama nueva.
**Date**: 2026-11-28 · **Spec**: [spec.md](spec.md).
Estado: implementación Web local operativa, T002 acreditada y28migraciones locales.
Prioridad autorizada29/11/2026: solo Web y aceptación manual por el responsable.
Android y sus preparativos quedan aplazados; no bloquean el cierre Web actual.
Las menciones de planificación Android inferiores son antecedentes, no tareas vigentes.
Resultado vigente: [implementación](../../docs/evaluacion/evidencias/019-imagenes-storage-yape/implementacion-local.md).
BRANCH de setup-plan identifica el contexto Spec Kit, no una rama Git creada.

## Summary

Capacidad modular de archivos con puertos sustituibles y adaptadores Supabase.
Primera integración: editor y pago Yape actuales. Subida a preparación privada bajo
RLS; validación real en Edge; referencia publicada por PostgreSQL; bytes leídos con
autorización por solicitud. No simular transacción distribuida Storage/PostgreSQL.

## Technical Context

- **Language/Version**: TypeScript 6.0.3, Expo 58.0.25, React 19.3, RN 0.88.1,
  Deno/Edge local vigente, PostgreSQL 17.11, Storage API local v1.88.0.
- **Primary Dependencies**: Supabase JS 2.119.0 instalado. Android: evaluar e instalar
  con Expo document-picker ~58.0.5 y file-system ~58.0.13 al implementar. Image-picker
  ~58.0.10 e image-manipulator
  ~58.0.16 queda para fotos futuras; no hace falta para esta entrega QR.
- **Server decoder**: candidato de ensayo `@imagemagick/magick-wasm@0.0.46`,
  como recursos locales verificados del adaptador, sin imports remotos en ejecución.
  Gate pendiente, no compatibilidad acreditada; [investigación](research.md).
- **Storage**: dos buckets privados; referencias, metadatos y cola privados.
- **Testing**: Node, Deno, SQL/RLS, HTTP local y aceptación nueva Web/Android;
  no repetir campañas k6, EQ09 ni disponibilidad anteriores.
- **Target Platform**: Web y Android; prioridad Web y cierre conjunto.
- **Project Type**: SaaS modular, sin API Node de negocio ni microservicios nuevos.
- **Performance Goals**: sin trabajo de imágenes en confirmación de reservas.
  Gate del decoder: CPU ≤2 s y memoria ≤256 MiB en el conjunto aceptado, pendiente
  de ensayo; es presupuesto nuevo del componente, no resultado ni cambio a EQ.
- **Constraints**: 5 MiB, un frame, lados 128–4.096, máximo 4.194.304 píxeles;
  I/O acotado a 15 s y espera cliente 30 s con reconciliación de resultado incierto.
- **Scale/Scope**: un QR vigente por barbería; rechazar otros propósitos hasta
  sus especificaciones y permisos. No modificar las 26 migraciones anteriores.

## Constitution Check

| Gate          | Decisión anterior y posterior al diseño                                      |
| ------------- | ---------------------------------------------------------------------------- |
| I–III         | Núcleos sin File/Blob/SDK/SQL/HTTP; puertos propios y composición explícita  |
| IV/IX         | Desarrollo y verificación Web/Android; evidencia Web no cierra Android       |
| V             | Edge modular y Storage; script de mantenimiento es cliente operativo, no API |
| VI            | Autoridad vigente de pagos, identidad, tenant, intención y RLS               |
| VII           | Sin cambios a ConfirmarReserva, snapshots, report-yape, receive o refund     |
| VIII/XI       | Diseño primero; revisar con responsable antes de implementar/migrar          |
| X             | Errores accesibles, pruebas por riesgo y ningún éxito supuesto               |
| Restricciones | Solo local; Cloud/k6/OAuth/Resend/evidencias anteriores intactos             |

Diseño conforme, sin enmienda constitucional. Si falla el ensayo del decoder,
detener antes de migraciones y presentar alternativa; no debilitar la validación.

## Project Structure

### Documentation (this feature)

```text
specs/019-imagenes-storage-yape/
  spec.md, plan.md, research.md, data-model.md
  reconciliacion.md, quickstart.md, tasks.md
  contracts/image-api.md
  checklists/requirements.md
```

### Source Code (planned; no files created in this phase)

```text
src/features/image-assets/{domain,application,infrastructure,presentation}/
src/features/reservations/{domain,application,presentation}/
src/composition/yape-image-bridge.tsx
supabase/functions/image-command/index.ts
supabase/functions/_shared/image-assets/{domain,application,infrastructure,presentation}/
supabase/functions/_shared/image-assets/composition.ts
supabase/functions/_shared/reservations/{application,infrastructure}/
supabase/functions/_shared/reservations/composition.ts
supabase/migrations/                              futura migración generada por CLI
tests/{unit,server,integration,presentation}/image-assets/
tests/fixtures/image-assets/
scripts/run-image-maintenance-local.mjs
docs/evaluacion/evidencias/019-imagenes-storage-yape/ evidencia nueva
```

**Structure Decision**: los checkers actuales prohíben imports entre features,
incluso entre núcleos. Conectar mediante `src/composition/` y la entrada Edge
que inyecta fábricas de composición; puertos estructuralmente compatibles con
mapeos explícitos. No debilitar checkers. El núcleo genérico no importa reservas;
la integración Yape permanece en reservas y su SQL, usando el puerto inyectado.

## Decisiones arquitectónicas

### D01 — Preparar, validar y publicar

1. Edge verifica identidad y facultad de configurar pagos; crea intención de 10 min,
   vinculada a actor, tenant, propósito, ruta UUID, revisión y requestId.
2. Adaptador cliente sube a `image-staging` con JWT, INSERT y `upsert:false`.
   No conceder SELECT/UPDATE/DELETE al cliente en los buckets.
3. Finalizar reclama lease de 120 s; descarga como máximo 5 MiB y comprueba formato
   real, imagen completa, un frame, dimensiones y píxeles. Staging nunca se sirve.
4. Genera PNG sin pérdida, sin remuestreo/recorte, retirando metadatos. Comprueba
   igualdad de píxeles orientados y salida ≤5 MiB; sube a clave nueva e inmutable
   en `image-assets`. Si excede el límite, rechaza, sin comprimir con pérdida.
5. PostgreSQL compara revisión/configuración, revalida autoridad y publica datos
   de pago y referencia en una transacción. Antes del commit sigue activo el QR
   anterior. Fallo posterior al upload deja candidato conocido para reconciliar.

File/Blob, URI Expo, URLs/buckets, SDK, ArrayBuffer de transporte y WASM quedan en
adaptadores/presentación. Usar un transporte Storage dedicado, fijado al mismo
proyecto y sin redirects; no abrir la allowlist del transporte Auth/negocio existente.

### D02 — Guardado coordinado y compatibilidad con configure

Guardar cambios coordina todo el borrador. `qrChange` es unión cerrada:
mantener, sustituir por intención o retirar. No aceptar rutas/URLs/propietarios,
estados validados ni hashes confiados del cliente.

Wrapper SQL nuevo comprueba revisión bajo locks, delega en configure existente y
vincula la imagen dentro de la misma transacción. El hash SHA-256 de instrucciones
UTF-8 exactas y la revisión monotónica se calculan en servidor. Preservar claves
cerradas y validación de tolerancia/texto anteriores. No añadir columnas a
`private.care_settings`: su INSERT vigente es posicional.

Un trigger AFTER INSERT OR UPDATE ante cambios reales de care_settings invalida el vínculo si cambia el
texto y actualiza la revisión, incluso con escritores antiguos. La operación nueva
reasocia solo un candidato validado para el texto nuevo dentro de su commit.
Mantener un QR con texto cambiado se rechaza hasta sustituir o confirmar guardado
sin QR. Cada cambio real de solo QR también avanza revisión bajo lock; replay y
no-op no la avanzan. No asumir incremento exactamente1 cuando interviene el trigger.
Conservar btrim del guardado heredado: calcular huella sobre el texto realmente
persistido, sin normalización adicional al compararlo con instrucciones históricas.
Una tabla privada image_operations guarda recibo y resultado transaccional de
todos los saves, incluidos keep/remove sin uploadId. Consultar por requestId y
reproducir resultado antes de evaluar una revisión ya superada; revalidar permiso
vigente y no restaurar el archivo de un recibo histórico. No repetir eventos.

Conservar orden de locks de configure/authority vigente; después vínculo/intención.
Claim de validación en transacción corta antes de I/O. Nunca sostener una
transacción mientras descarga, decodifica o sube bytes.

### D03 — QR vigente e instrucciones históricas

Decisión expresa del responsable, 28/11/2026: mostrar el QR solo si sus instrucciones
asociadas coinciden exactamente con `private.booking_care.yape_instructions_snapshot`.
Aplica también a citas antiguas. El servidor obtiene ambos textos; no confía en
huellas del cliente. Cualquier diferencia conserva texto y oculta QR.
No agregar snapshots QR, backfill ni columnas a reservas ni tocar ConfirmarReserva.
Deshabilitar Yape actual o retirar el vínculo impide servir el QR vigente.

### D04 — Lectura privada y autorización por solicitud

Descarga por Edge con JWT validado y autorización actual en SQL. Contexto: barbería
para administración o reserva para atención/pago, nunca una ruta arbitraria.
Administrador con operations previsualiza su tenant; dueño de cita y personal
con lectura care autorizada se limitan a la reserva confirmada con Yape pendiente,
sin cancelación/inasistencia y con instrucciones coincidentes.

PNG con `Cache-Control: no-store`, `nosniff` y CORS restringido. No emitir signed
URLs ni conceder SELECT directo al usuario: un enlace firmado puede sobrevivir a
la política que autorizó su creación. Web usa objeto temporal y lo revoca al
cerrar/cambiar contexto; Android elimina su caché temporal. No prometer revocar
bytes ya descargados legítimamente.

### D05 — Limpieza recuperable

Cola privada creada con los cambios transaccionales. Cargas vencidas/candidatos
fallidos: procesar tras 10 min; versiones retiradas: tras 5 min. Antes de borrar,
bajo lock comprobar ausencia de vínculos y lease válida y pasar a deleting;
un objeto deleting no puede reasociarse. Solo claves registradas, nunca barrido
por prefijo. 404 del proveedor es eliminación idempotente; otros fallos quedan visibles.
Backoff 1/5/15/60 min; cinco fallos requieren intervención sin perder el trabajo.

Operador local `--once`/`--watch` cada 5 min, máximo 20 objetos por lote, lease de
ejecución única; invoca mantenimiento Edge con credencial privada server-side y
destino fijo local. JWT de usuario normal no permite mantenimiento. Sin cron Cloud,
servicio de pago ni workflow. Cierre exige reconciliación independiente de la UI.

### D06 — Interfaces y extensiones

Conectar editor/lector mediante puertos y slots desde composición: no obliga a
añadir campos a CareView ni rompe care anterior. Backend sin capacidad conserva
texto/pagos y explica que no puede guardar QR. Activación inicial solo local.

Fotografías, portada y galería añadirán targets, referencias y permisos explícitos;
compresión fotográfica será otra política/adaptador. No crear buckets públicos ni
campos para esos usos en esta entrega, ni aplicar compresión fotográfica al QR.

## Secuencia y gates

1. Revisión del responsable antes de implementar/migrar.
2. Ensayo mínimo WASM/Edge y SDK58, licencia, integridad, empaquetado y límites.
3. Pruebas de núcleo/contratos; generar migración por CLI y ensayar solo local,
   guard de destino/respaldo/autorización vigente antes de aplicar.
4. US1 publicación, US2 lectura contextual, US3 fallos/carreras/retiro,
   US4 mantenimiento, sustitución de adaptadores y plataformas.
5. Regresiones dirigidas 004/005/017 y controles de calidad con umbrales intactos.
   Evidencia nueva: no modificar ni repetir los paquetes acreditados Sprint 2.

## Complexity Tracking

Sin excepciones constitucionales. Dos buckets y una cola permiten aislar material
sin validar y recuperar fallos parciales. No crear framework de plugins, jerarquías
base, API Node ni tablas de futuros usos sin una necesidad implementada.

## Precisiones de concurrencia y plataforma

Cada claim lleva fence/token nuevo. Toda transición/commit exige ese token y lease
de validación vigente; un validador antiguo no puede publicar después de un reclaim.
Cada intento registra su clave canónica distinta antes de PUT. GC exige lease
propia vigente y ausencia de una lease de validación activa. Si llega una subida
tardía después de expirar el claim o borrar el objeto, no se publica: se compensa
y el tombstone conserva su clave, con verificación periódica cada 60 min y reborrado
si reaparece. No descartar esa clave por un primer404 o por perder al worker.
Este seguimiento paginado usa los mismos lotes acotados; no enumera todo Storage.

El perfil existente local-team-authority es Web-only. No retirar ese guard.
Para Android, verificar el perfil local ya existente con loopback mediante
adb reverse de 54421/8081 y selección local explícita, sin Google. Si necesita
un ajuste adicional del perfil, documentarlo y verificar su alcance antes del
recorrido, sin ampliar silenciosamente los hosts permitidos ni tocar Cloud.
