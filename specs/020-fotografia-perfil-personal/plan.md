# Plan020 — Foto personal Web

29/11/2026. Ejecutado exclusivamente local; aceptación visual del responsable pendiente.
Stack/dependencias actuales, sin otro proveedor, servidor o sistema de archivos.

## Decisiones técnicas implementadas

Ampliación29/11: editor y avatar profesionales consumen PersonalPhotoContext
existente. Lectura contextual nueva por shopId/barberId: requiere RPC específica
porque el contrato anterior es exclusivamente del titular. Migración solo de
función/ACL, sin tablas/datos/buckets; revalida condiciones de booking_catalog
(publicación, membresía/perfil activos y horario) sin impersonar auth.uid ni
dar al cliente acceso a userId. Entrada Edge existente, mismos adaptadores.

1. Reutilizar ambos buckets privados, selector/transporte Web, decoder vendorizado
   y limpieza019. No reutilizar su política de QR sin pérdidas para una fotografía.
2. Salida fotográfica: WebP estático, calidad80, orientación corregida, sin metadatos,
   caja máxima512×512 manteniendo proporciones y sin ampliar imágenes pequeñas.
   Límite propuesto512KiB de salida. Validar compatibilidad y coste con fixtures
   fotográficos antes de migrar; conservar presupuesto del worker256MiB/CPU2s.
   El gateQR anterior no acredita automáticamente este procesamiento.
3. Extender el ámbito de las tablas de ciclo019 con dos propósitos cerrados:
   yape-qr ligado a barbería y personal-avatar ligado al actor. Para personal,
   barbershop_id será null y se exigirá titular por identidad. No introducir un
   contexto JSON genérico ni un tenant ficticio. Mantener columnas/firmas QR.
4. Antes del SQL, demostrar restricciones: imagen personal e intención deben
   coincidir en upload/actor/propósito, incluso con barbershop_id null. Añadir
   claves/restricciones explícitas; no confiar en una FK compuesta que omite
   validación por contener null. Revisar datos existentes para validación aditiva.
5. Único vínculo nuevo previsto: private.personal_profile_image(user_id, asset_id,
   revision). Solo un vínculo vigente por cuenta. Sin columna binaria ni URL pública
   en profiles; nombre/teléfono y permisos existentes intactos.
6. Reutilizar image_operations/cleanup. Idempotencia personal con índice parcial
   actor/action/requestId para ese propósito: null en barbería no puede permitir
   duplicados. La clave QR por barbería conserva su semántica anterior.
7. Autorizar staging por propósito explícito: QR conserva autoridad vigente de
   barbería; avatar exige auth.uid=actor y perfil válido. No SELECT/UPDATE/DELETE
   directo ni upsert. Lectura final solo por Edge y únicamente para su titular.
8. Comandos personales cerrados en la entrada image-command, despachados a casos
   propios antes del procesamiento QR; sin importar perfiles desde image-assets.
   Composición inyecta lectura de avatar al perfil/header. No modificar reglas Yape.
9. Guardado con revisión/recibo, candidato inmutable, anterior hasta commit y cola
   durable después. Reutilizar puertos actuales donde coincidan; no copiar otro
   motor de limpieza. Si adaptar el esquema rompiera QR, detener antes de aplicarlo.

## Orden y verificación

Pruebas antes del código: política/autoridad y conversión de foto; después SQL en
restauración aislada. Antes de migración local: respaldo privado verificable,
destino explícito/dry-run e integridad de referencias QR y datos originales.
Migración aditiva generada por CLI; no editar las28 anteriores ni Cloud.

Integración A/B, referencias/recibos, sustitución/retiro y respuesta perdida;
regresiones acotadas de perfil006/QR019. Checkers/tipos/lint y cobertura intactos.
Sin pruebas visuales automatizadas: instrucciones de aceptación para el responsable.
Android sin implementación/preparación. No fotografías públicas en esta etapa.

Resultado: CLI3.1.0 generó20261129173426_personal_profile_photo.sql. Restauración
verificada tabla por tabla, cuatro contratos SQL con rollback y dry-run54422
aprobados antes de aplicar. Ajuste del ensayo: propietarios de funciones/tabla
nuevas alineados con postgres, sin abrir grants de usuario. La columna purpose
añadida a operaciones es un cambio previsto; comparación de datos originales
excluye esa columna nueva, no sus valores anteriores. Datos QR preservados.
