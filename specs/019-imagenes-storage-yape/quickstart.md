# Validación reproducible prevista — 019

Este procedimiento se ejecutará después de revisar el diseño y autorizar la
implementación. No se ejecutó para preparar estos documentos; no acredita resultados.

## Prerrequisitos y guardas

- Entorno habitual `app-barberia-002-local`, API54421/PG54422, Storage preparado,
  autenticación por contraseña; Cloud y laboratorio k6 fuera del alcance.
- Reutilizar credenciales privadas existentes, sin imprimirlas ni publicar tokens.
  Fixtures de019 identifican recursos nuevos y no modifican reservas/perfiles anteriores.
- Dos tenants de prueba con membresías efectivamente diferentes; verificar esa
  condición, no asumirla porque el archivo de cuentas diga administradorA/B.
- Respaldo previo ya restaurado y verificable; comprobar vigencia, no generar otra
  copia por rutina. Si cambió la base de forma relevante, evaluar ese cambio antes de migrar.

## Orden mínimo

1. EjecutarT002: compatibilidad real del decoder y recursos Deno. Si falla, detener
   antes de SQL; no sustituir decodificación por una revisión de MIME.
2. ResolverT003: versiones SDK58 y conectividad Android local; no retirar guardas
   ni usar credenciales/URL Cloud para evitar un bloqueo.
3. Generar archivo nuevo con la CLI instalada, solo tras aprobación:

   ```powershell
   $env:DO_NOT_TRACK = '1'
   $sb = '.\node_modules\@supabase\cli-windows-x64\bin\supabase.exe'
   & $sb migration new image_assets_yape_qr
   ```

4. Escribir el SQL completo, probarlo en copia aislada y comprobar destino efectivo
   antes de aplicar. CLI3.1 es local por defecto; fijar directorio y proyecto, nunca
   utilizar --remote, ni siquiera su variante URL. El dry-run debe enumerar solo
   el nuevo archivo, no las26 migraciones ya acreditadas:

   ```powershell
   & $sb db push --workdir (Get-Location).Path --skip-vault --dry-run
   ```

5. Aplicar únicamente tras gates/autorización; activar solo image-command local,
   sin despliegues Cloud. Implementar capacidades e interfaces y ejecutar el conjunto nuevo.

## Recorrido funcional y seguridad

| Caso                                                   | Resultado exigido                                                    |
| ------------------------------------------------------ | -------------------------------------------------------------------- |
| AdminA guarda QR válido y otra sesión recarga          | Mismos datos/archivo canónico persistidos                            |
| AdminA modificaB por ID/ruta/intención                 | Denegado sin bytes privados ni cambios                               |
| Barbero sin administración intenta guardar             | Denegado aunque esté activo en ese tenant                            |
| Cliente dueño, Yape pendiente, texto exacto            | QR vigente visible                                                   |
| Otro cliente, barbero no asignado, tenant ajeno        | Sin QR ni información privada                                        |
| Cita antigua compatible                                | QR vigente sin cambiar snapshot ni reserva                           |
| Notas/espacios/instrucciones diferentes                | Texto histórico intacto y QR oculto                                  |
| Formato falsificado/truncado/animado/bomba de píxeles  | Rechazo antes de publicar                                            |
| QR conocido válido                                     | Mismos píxeles orientados, dimensiones y lectura antes/después       |
| Dos saves de misma revisión, incluidos solo-QR         | Uno aplica; otro conflicto recuperable                               |
| Respuesta perdida keep/remove/replace                  | Consultar por requestId y replay sin volver a escribir               |
| Permiso revocado durante carga                         | Sin publicación; candidato recuperable por limpieza                  |
| PUT/commit/DELETE fallan                               | Anterior conservado antes del commit; cola persistente después       |
| Validador vencido reaparece tras reclaim/GC            | Fence bloquea commit; objeto tardío se elimina por tombstone         |
| Intentos directos de leer/upsert/borrar/firmar Storage | Rechazados con JWT usuario                                           |
| Retiro y dos ciclos de limpieza tras gracia            | Sin referencia visible y sin huérfanos del caso; activos conservados |
| Confirmar pago/receive/refund                          | Contratos, autorización e importes anteriores sin cambios            |

Web: usar el iniciador local existente; verificar teclado, mensajes textuales,
carga/error, vista previa no guardada y avisos de éxito existentes sin rediseñar.
Android: perfil local permitido, Google desactivado y backend explícito; si hace
falta, adb reverse54421 y8081 para loopback del dispositivo. local-team-authority
continúa siendo Web-only. Usar dispositivo/cliente compatible ya disponible;
si se requiere build adicional, comunicarlo antes y mantener gate pendiente.

## Comandos de verificación después de implementar

```powershell
npm run typecheck
npm run lint
npm run format:check
npm run architecture:check
npm run architecture:server
npm run test:client
npm run test:server
npm run coverage:client
npm run coverage:server
npm run docs:api:check
```

Los runners ya incluyen imágenes trasT035. Los harnesses de integración `tests/integration/image-assets/`
deben exigir destino local y manifiesto propio antes de escribir.
Operador implementado: `node scripts/image-cleanup-local.mjs --once` o `--watch`,
con destino fijo habitual y credencial privada preparada bajo
`.artifacts/019-images/runtime/runtime.env.private`. No imprimir/copiar esa
credencial al cliente ni ejecutarlo contra Cloud. --watch consulta cada5min;
no se instaló un servicio automático del sistema operativo.

## Comprobación Web del QR implementado

Inicio habitual desde la raíz del proyecto:

```powershell
& .\.artifacts\local-prestorage\INICIAR-WEB-LOCAL.ps1
```

El iniciador fija local-team-authority, API54421, Web8081 y Google deshabilitado.
Detener previamente solo un Metro propio que ya use8081; no iniciar otro encima.
Credenciales sintéticas existentes: `.artifacts/004-client/credenciales-locales.json`,
consulta privada. Usar la barbería `019 QR synthetic …` para no alterar datos anteriores.

Administración → Pagos y reglas → Editar datos → seleccionar QR → Guardar cambios.
Recargar o abrir una segunda sesión: debe conservarse. Probar sustitución/retirada
con confirmación. Cliente dueño de la reserva019 → Mis reservas → Consultar atención
y pago: QR solo cuando las instrucciones guardadas coinciden exactamente con el
snapshot y Yape permanece pendiente. El QR sintético NO debe usarse para pagar.

Si cambian instrucciones, sustituir o retirar explícitamente el QR; no se mezcla
uno nuevo con el texto histórico. La validación no acredita titularidad bancaria.
Android y fotografías siguen pendientes; ver tasks.md y las evidencias019.

Si se pierde la respuesta después del guardado, la aplicación consulta el recibo
autorizado sin subir otra vez. En incertidumbre, usar «Reintentar guardado pendiente».
Si se confirma que la intención fue rechazada o venció, el mensaje permite pulsar
Guardar cambios para una nueva subida explícita del mismo borrador. Un fallo al
consultar el estado no se cuenta como guardado ni habilita un PUT automático.

## Evidencia y cierre

Guardar crudos/secretos únicamente en `.artifacts/019-images/`; publicar solo
reportes sanitizados nuevos con comando, entorno, versiones, commit+diff, duración
y resultado. Comparar reservas/pagos/membresías anteriores y objetos activos.
No borrar fixtures ajenos ni evidencias anteriores para obtener conteos convenientes.

EQ02: matriz de imágenes nueva, sin cerrar reseñas pendientes. EQ08: mismo caso y
puerto con adaptador real/doble, sin cambiar reglas; ejecutar checkers y regresiones
pertinentes. Reutilizar antecedentes; no repetir k6/mixta, EQ09 ni disponibilidad.
019 solo cierra con evidencia funcional Web y Android; un gate pendiente se informa.
