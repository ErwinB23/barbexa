# 026 — Procedimiento seguro

**Decisión vigente30/11:** limpieza mediante [Worker Free](../../workers/barbexa-maintenance/README.md),
no Cron/pg_net/Vault de Supabase. No ejecutar `supabase/operations/026-image-cleanup.sql`:
retirado con guarda. Acceso único Worker/Pages: `scripts/cloudflare-auth.ps1`.
Activar trigger solo tras Secrets y CI; cerrar P008 únicamente con evento cron real.
Las referencias a extensiones siguientes conservan el plan inicial, ya sustituido.

Estos pasos mutantes no se ejecutaron en fase 1 y necesitan autorización posterior.

1. Fijar candidato y hashes. Cotejar Cloud mediante API de solo lectura, exigir destino y columnas reales. Preservar las dos notas descriptivas del historial; no usar migration repair.
2. Respaldar esquema, datos, roles, ACL, historial y configuración recuperable en ubicación privada protegida. Verificar inclusión de Auth y metadatos de Storage: el dump predeterminado no se considera respaldo completo sin comprobar su alcance. Credenciales fuera de reportes y Git.
3. Respaldar archivos de Storage por separado con manifiesto bucket/key/tamaño/hash. Actualmente hay cero objetos: registrar un manifiesto vacío y volver a comprobarlo antes de intervenir. No importar Storage, cuentas ni fixtures locales.
4. Restaurar en PostgreSQL aislado compatible y ensayar las diez migraciones. Comparar roles, extensiones, esquema, RLS, permisos, funciones y datos. Custodia y uso de datos reales requieren autorización específica; no copiarlos al laboratorio k6 ni al habitual. No crear una pila completa ni un proyecto de pago para este ensayo.
5. Tras respaldo y ensayo aprobados, revisar CLI y dry-run con destino explícito. Comando futuro, no ejecutado:

```powershell
npx.cmd --no-install supabase db push --dry-run --skip-vault --remote=vuoncrtkkkquvddunrxx
```

No usar include-all, seed, roles, db reset o reparación de historial por defecto. Aplicar las pendientes requiere autorización separada; no modificar archivos históricos. No confiar en una salida CLI sin datos verificables. 6. Desplegar Edge compatible y verificar JWT, RLS, CORS y Storage antes de activar capacidades del frontend. Extensiones, Vault y job de limpieza requieren autorización; conservar los límites originales del procesamiento de imágenes. 7. Verificar el candidato local completo mediante los comandos existentes: npm run check, npm run docs:api:check y node scripts/export-web-ci.mjs. Integraciones SQL/HTTP solo en entorno local autorizado. No repetir k6, Playwright acreditado ni disponibilidad de una hora. Estos controles no se ejecutaron en fase 1. 8. Publicar frontend, DNS/HTTPS y CD únicamente después de autorización. Verificar rutas directas/F5, callbacks y recuperación. El responsable realiza aceptación visual; un recorrido público acotado con datos sintéticos debe estar autorizado y distinguirse de pruebas anteriores. 9. Ante fallo, detener la publicación, conservar evidencias y consultar estado. No restaurar automáticamente ni revertir todo el esquema: preferir corrección aditiva compatible. Una restauración completa necesita autorización, reconciliación de escrituras posteriores y recuperación separada de objetos Storage.
