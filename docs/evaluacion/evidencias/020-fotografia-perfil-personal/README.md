# 020 — Fotografía personal Web local

29/11/2026; implementación técnica, aceptación manual pendiente. Sin Android,
Playwright, Cloud, nuevos paquetes ni otro sistema de almacenamiento.

- Selección, vista previa, guardar, sustituir y retirar desde Mi cuenta/perfil.
- Avatar de cabecera privado; retirada recupera iniciales. Cambio de cuenta
  desmonta el proveedor y revoca las URL temporales. No lectura comercial.
- WebP calidad80, caja512×512 sin ampliar, metadatos retirados, máximo512KiB.
  Entrada estática PNG/JPEG/WebP hasta5MiB, lados128–4096, área≤4.194.304píxeles.
- Reusa buckets/decoder/objetos/recibos/limpieza019. Una tabla de vínculo personal;
  propósito/propietario explícitos e idempotencia con tenant null sin duplicados.
- Migración20261129173426;29 locales. Backup lógico privado con roles/configuración,
  restauración por hashes y cuatro contratos SQL aprobados antes de aplicar.
  Las46 reservas presentes al comenzar020 y los datos originales QR se conservaron.
  Cambios Auth de última conexión por sesiones sintéticas separados del negocio.

## Verificaciones ejecutadas

- Conversión en worker Edge final: CPUmáxima1050ms; pico observado121,63MiB;
  valor conservador151,14MiB. Límites256MiB/CPU2s intactos. Pared máxima2,17s
  separada de CPU. Dos fixtures exigentes; no acredita capacidad concurrente.
- SQL: cuentaA/B, rechazo de identidad enviada, referencia propia, CAS/recibos,
  FK de propietario/propósito, GC respetando foto activa, retirada y QR intacto.
  Regresiones SQL019: contexto, permisos y leases; rollback en clon sin red.
- HTTP/Auth/Storage reales: publicación, WebP privado, respuesta perdida recuperada
  sin repetir PUT/save, aislamiento A/B, archivo inválido415, reemplazo y retirada.
  Cliente sin administración: configuración200/lectura ausente204, sin modificar foto.
- Runner cliente556/556, cobertura núcleo100%líneas/funciones y93,38%ramas.
- Deno imágenes50/50; decoder QR+foto11/11. Perfil/transporte14/14.
- TypeScript, lint, formato, arquitectura cliente/servidor y OpenAPI4/4 aprobados.
  No se repitió el pipeline general ni se atribuye CI publicada a estos cambios.

Crudos privados: `.artifacts/020-personal/`: `rehearsal-result.json`,
`integrity-final.json`, `worker-verified.json`, `client-final.log`,
`integration/9f40c299-c5b0-4da5-9c7e-34946c0eb575/result.json` y logs de controles.
Intentos previos conservados: arranque Edge502, manejo del204 y expectativa400/415
del arnés corregidos; no se cuentan como aprobaciones. Un bloqueo de montaje de
Windows se resolvió con un directorio temporal nuevo, sin borrar evidencia/volumen.

## Comprobación manual del responsable

Desde la raíz: `& .\.artifacts\local-prestorage\INICIAR-WEB-LOCAL.ps1`.
En Mi perfil seleccionar una foto dentro de los límites y pulsar Guardar fotografía.
Recargar: se conserva y aparece en el avatar de cabecera. Sustituir; retirar,
confirmar y guardar: vuelven las iniciales. Entrar con otra cuenta: no verá la foto
anterior. Nombre/teléfono, roles y QR Yape deben conservar su comportamiento.

La limpieza diferida usa `node scripts/image-cleanup-local.mjs --watch`, ya existente;
no se instaló un servicio del sistema. Clon/probes020 detenidos, volúmenes intactos.
Fotos profesionales/comerciales, Cloud y aceptación visual no se declaran terminados.
