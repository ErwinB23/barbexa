# P010 — Credenciales de cierre

**Revocación y retirada de copias completadas.** El responsable eliminó los dos
temporales BARBEXA-Sprint3-produccion. El 30/11/2026 a las 21:51:47 (Lima),
Cloudflare y Supabase rechazaron las credenciales guardadas con HTTP 401.
Cloudflare informó success=false/código 1000. Como controles independientes,
Pages CD y el token de auditoría de Supabase devolvieron HTTP 200.

A las 21:52:12 se retiraron exclusivamente cloudflare-production.clixml y
supabase-production-deploy.clixml de LocalAppData/BARBEXA/credentials.
Los otros cinco archivos de credenciales mantienen sus hashes. No se rotó ningún
secreto operativo ni se alteraron respaldos, GitHub Secrets o Workers Secrets.

[Resultado sanitizado](../../docs/evaluacion/evidencias/026-produccion-web/P010-credenciales-retiradas.json).
La comprobación anterior que todavía devolvía HTTP 200 queda conservada como
[antecedente](../../docs/evaluacion/evidencias/026-produccion-web/P010-revocacion-verificacion.json), superado por este resultado.

| Credencial | Decisión | Motivo y momento |
| --- | --- | --- |
| cloudflare-production.clixml; temporal BARBEXA-Sprint3-produccion | Revocado; copia DPAPI retirada | HTTP 401 confirmado. Pages CD independiente conservado. |
| supabase-production-deploy.clixml; temporal BARBEXA-Sprint3-produccion | Revocado; copia DPAPI retirada | HTTP 401 confirmado. Auditoría, contraseña PostgreSQL y JWT operativo conservados. |
| cloudflare-pages-deploy.clixml; token BARBEXA-PAGES-CD y Secret GitHub CLOUDFLARE_PAGES_API_TOKEN | Conservar | CD protegido en environment pages-production/main. Renovar de manera planificada antes de caducar, sin sustituirlo por el administrativo. CLOUDFLARE_ACCOUNT_ID es identificador, no contraseña. |
| supabase-production-service-role.clixml; BARBEXA_IMAGE_MAINTENANCE_JWT del Worker | Conservar operativo | Credencial privilegiada usada por mantenimiento; no es el PAT temporal. Deshabilitar/rotar claves heredadas afecta consumidores compartidos y requiere un procedimiento separado. Riesgo residual de bypass RLS ya documentado. |
| supabase-production-image-maintenance.clixml; BARBEXA_IMAGE_MAINTENANCE_SECRET | Conservar | Segundo secreto del endpoint; no eliminar ni sustituir durante limpieza de datos. |
| supabase-production-postgres.clixml | Conservar con ACL privada | Contraseña existente para respaldo, recuperación y limpieza autorizada; no revocarla como token administrativo. |
| supabase-sprint3-readonly.clixml | No necesario para 026; revocable por el titular | Auditoría final concluida. Se conserva hasta revocación expresa en Dashboard y comprobación; no pertenece a CD ni al Worker. |
| Google OAuth, SMTP/Resend, claves operativas Supabase | Conservar | Autenticación, correo y servicios activos. No cambian con la eliminación selectiva de cuentas de prueba. |


No quedan operaciones de cierre que requieran los dos temporales retirados.
Una futura intervención administrativa exige su propia autorización y acceso
apropiado; no sustituirlos por el token exclusivo de Pages CD ni ampliar auditoría.
Conservar respaldos privados y claves operativas bajo su custodia actual.

Evaluación final: no se necesita el token de auditoría para la aplicación, CD, Worker
ni UptimeRobot. Puede revocarse desde Supabase cuando su titular lo decida; no es
un bloqueo del cierre y no se amplían permisos para autorrevocarlo. Su copia cifrada
se conserva hasta acreditar revocación. Los dos temporales de escritura siguen
revocados, no se recrean para verificar documentación.
