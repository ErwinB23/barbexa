# 019 — calidad y trazabilidad local

29/11/2026, checkout main basado en7628631, cambios de019 sin commit. No es una
nueva evaluación del Sprint2 ni acredita otro despliegue. Se conservan los
umbrales originales, las26 migraciones anteriores y las evidencias históricas.

## Verificaciones

- `npm run check`: tipos, lint, formato, checkers cliente/servidor y pruebas.
  La ejecución íntegra aprobada se conserva en
  `.artifacts/019-images/check-approved-candidate.log`; el control posterior a
  las regresiones finales está en `check-web-complete.log`. Tras añadir
  reconciliación de respuestas perdidas, `check-recovery-final.log`: aprobado.
- Núcleo cliente:100% líneas/funciones y93,18% ramas en el conjunto final;
  límites100/100/90 sin cambios. Cobertura incluye el módulo nuevo por inventario.
- Núcleo servidor:100% líneas/funciones/ramas en la medición dirigida del conjunto
  completo, incluidos contratos, ciclo y limpieza de imágenes. El decoder real
  se prueba aparte con permiso de lectura acotado, nunca permisos HTTP/SQL.
- `npm run docs:api:check`: OpenAPI3.0.3 válido, cuatro pruebas aprobadas;
  image-command documentado con servidor local y salida PNG/204. Swagger sigue
  sin ejecución interactiva, validadores externos ni credenciales persistidas.
- Fronteras: fixtures nuevos de puerto independiente y rechazo del import entre
  image-assets/reservations, aplicados por ambos checkers sin modificar sus reglas.
- Regresiones de Yape/care/pagos existentes, más pruebas de rechazo de JPEG con
  contenido adjunto y descarte de bytes que terminan de llegar tras cambiar sesión.

El check final aprobó531 pruebas del runner con cobertura,656 de cliente,
40 fixtures del checker cliente,47 del servidor,18 guardas de entorno,
143 pruebas Deno de núcleo/adaptadores y9 del decoder real. Son ejecuciones
por runner que pueden compartir casos; no sumar esas cifras como tests únicos.
Solo los comandos con --execute operaron fixtures locales; el check general
no ejecutó k6, Playwright ni las integraciones mutantes019.

Regresión adicional reproducida antes de corregir: una intención rechazada podía
quedar bloqueada en reintentos inciertos. `recovery-red.log` conserva tres fallos
esperados; `recovery-green.log` y el check final acreditan la solución. El caso de
uso consulta el recibo vigente y, si corresponde, la intención. Un recibo committed
recupera el resultado sin otra escritura; rejected/expired/cancelled permite un
guardado nuevo explícito. Un estado desconocido o fallo de consulta conserva la
incertidumbre y nunca dispara otra subida. Se comprueba nuevamente la identidad.
No se trata un error de Storage como pago recibido ni como guardado satisfactorio.

La restauración aislada aprobó30 aserciones adicionales de estados históricos,
igualdad exacta y recibos keep/remove, con rollback. Evidencia:
`context-matrix/5bb2dca6-5383-4d6d-838a-897551d42378/` bajo el directorio privado019.
La prueba de tombstone acredita dos DELETE reales con reaparición controlada y
QR vigente intacto; solo el reloj del fixture nuevo fue adelantado. La llegada
tardía fue simulada mediante una subida privilegiada de prueba, no mediante una
petición real que hubiese quedado en vuelo. Véase [web.md](web.md) para los dos
fallos de transporte E2E y [implementacion-local.md](implementacion-local.md).

El primer check bajo sandbox rechazó la junction de una prueba de seguridad
existente con EPERM. Se repitió fuera de esa restricción; no se omitió la prueba.
Los fallos de montaje/selector/permiso local del arnés Web y la regresión real de
remontaje del formulario se conservan separados; no se cuentan como aprobaciones.

## Atributos

| Atributo | Evidencia nueva de019 | Estado del alcance original |
| --- | --- | --- |
| EQ02, seguridad | Buckets privados, JWT real, autoridad vigente, RLS, acceso A/B, denegación directa, archivos inválidos, revocación y CAS | Añade evidencia de imágenes QR; no cierra reseñas ni todas las funcionalidades de imágenes futuras |
| EQ08, mantenibilidad | Núcleos sin HTTP/Supabase/SQL/DOM; puertos de selección/transferencia/validación/objetos/ciclo; dobles de memoria y adaptadores reales, checkers y cobertura | Independencia del núcleo acreditada en019; falta el escenario parametrizado de sustitución de proveedor y siguen pendientes mapas/fotos del escenario completo |
| Integridad de reservas/pagos | Lectura del QR no modifica snapshot/importe/pago; comparación de datos previos y reserva sintética nueva identificada | No se repiten ni sustituyen EQ03/EQ04/EQ06 de Sprint2 |

## Archivos y decisiones

Cliente: `src/features/image-assets/` y composición `yape-image-bridge.tsx`.
Reservas recibe puertos/slots propios; no importa UI de otro módulo. El núcleo
de imágenes tampoco importa el de reservas. `CareView` y confirmar/reportar/
recibir/reembolsar mantienen sus contratos anteriores.

Servidor: `_shared/image-assets/` y entrada `image-command/index.ts`. Las reglas
de configuración existentes se delegan en care_command, bajo transacción y lock
de la barbería; no se creó una segunda API Node ni un microservicio de negocio.

JS/WASM de ImageMagick son distribución upstream fijada y byte-idéntica según
`infrastructure/vendor/magick/provenance.json`, con LICENSE/NOTICE. El checker
arquitectónico **sí incluye** su JS: tsconfig permite allowJs y lo inventaría.
Solo lint/formato excluyen el artefacto generado de terceros para no reescribirlo.
No se excluyen nuestros adaptadores ni el núcleo. La declaración byte-only para
Deno evita introducir tipos browser Canvas del proveedor en el núcleo.

El perfil local sigue Web-only. Selector nativo preparado, lector/editor y
aceptación Android no acreditados. No se ha configurado un proveedor comercial
alternativo de imágenes ni se han implementado fotografías, favoritos o mapas.

## Comandos de reproducción acotada

```powershell
npm run check
npm run docs:api:check
node --test tests/integration/image-assets/transport.test.mjs
deno test --no-config --no-npm --no-remote --no-prompt tests/server/image-assets/commands.test.ts tests/server/image-assets/lifecycle.test.ts tests/server/image-assets/cleanup.test.ts tests/server/image-assets/storage-object.test.ts
```

Integración mutante019 y E2E son operadores explícitos y requieren fixtures
privados, destino54421/54422 y autorización; no ejecutarlos como auditoría rutinaria
ni asumir que son CI. Las campañas previas y el laboratorio k6 permanecen intactos.
