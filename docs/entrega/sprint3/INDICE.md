# Sprint 3 — índice de entrega

**Antecedente P010: BARBEXA reabierta y datos de prueba eliminados en aquel corte.** Aceptación M01–M16 confirmada, limpieza e integridad verificadas y configuración original restaurada. [Informe P010](CIERRE-P010.md).

P010/026 tienen cierre y publicación documental autorizados. Dashboard y observabilidad confirmados por el responsable; los límites de comprobación se conservan. Temporales revocados y copias retiradas. Las mejoras Web 027 tienen aceptación visual/funcional local y publicación autorizada; [resultados y límites](../../../specs/027-responsive-ux-rendimiento-web/resultados.md).
Aplicación: https://barbexastyle.online.

- [Recorrido manual M01–M16](../../../specs/026-preparacion-produccion-web/P010-ACEPTACION.md).
- [Cloudflare Free: evidencias y procedimiento único de Dashboard](../../../specs/026-preparacion-produccion-web/P010-CLOUDFLARE.md).
- [Vistas C4, despliegue y dos cachés](../../arquitectura/DESPLIEGUE-WEB.md).
- [P009, CI/CD, DNS, HTTPS y rollback](../../../specs/026-preparacion-produccion-web/P009.md).
- [JSON/CSV de producción](../../evaluacion/evidencias/026-produccion-web/README.md).
- [Observabilidad, métricas y límites](OBSERVABILIDAD.md).
- [SDD026 y tareas](../../../specs/026-preparacion-produccion-web/tasks.md).

## Rúbrica: reutilización y cierre mínimo

Esta tabla es una guía de evidencias, no una nueva evaluación ni una declaración
de cumplimiento integral. [Definiciones originales](../../evaluacion/RUBRICA.md).

| Criterios | Evidencia reutilizada / preparada | Pendiente de cierre |
| --- | --- | --- |
| 1–4 Problema, análisis, arquitectura ySDD | Propuesta académica histórica, Constitución, specs001–026, vistasC4 actualizadas | Enlaces consolidados en el cierre, conservando antecedentes. |
| 5 Pruebas unitarias/integración | Suites y cobertura existentes; CI46525077941 aprobada | Ninguna repetición general por documentación; evaluar solo defectos que aparezcan. |
| 6–7 E2E e interfaz | EQ09local y recorridos históricos; lista pública M01–M16 | Aceptación M01–M16 declarada por el responsable; sin navegadores/resoluciones especificados. Responsive/UX 027 aceptado por el responsable; [evidencia](../../../specs/027-responsive-ux-rendimiento-web/aceptacion.md). No acredita Android. |
| 8–9 Escalabilidad cliente/backend/BD | k6local y sus informes; transacciones/aislamiento existentes | No extrapolar aSupabaseFree ni aproducción;2.000VU no acreditados. |
| 10 Dominio,DNS,CDN | P009:dominios activos,HTTPS,redirecciones ySHA real | Responsable confirmó Dashboard; mínimo TLS/TTL/h3 con límites explícitos. |
| 11 Caché | MapTTL30s yCDN/browser policies conHIT/304 | Observación de caché del navegador durante el recorrido, si se quiere evidencia visual. |
| 12 CI/CD | Quality→buildpúblico→CDmain protegido;tokenPages separado | Mantener documentación/rotación; no tokenadministrativo enCD. |
| 13 k6 | Lectura1.000VU; mezcla25/50/100VU×600s en laboratorio | Meta2.000VU adicional pospuesta. Sin nuevas campañas ni pruebasCloud. |
| 14 Repositorios | Producto publicado; esquema/funciones como migraciones, nunca dumps | Publicación de documentación sanitizada autorizada; sin respaldos ni datos personales. |
| 15 Informe final | Índice técnico, evidencias, aceptación y limpieza consolidados | Limpieza/reapertura y cierre 026 documentados. Informe final expresamente aplazado. |
| 16 Sustentación | GuíaSprint2, aceptación pública y despliegue real reutilizables | Presentación breve; sin repetir campañas ni aceptación ya aprobada. |

## Cierre de la etapa

1. Credenciales resueltas: ambos temporales HTTP 401, dos copias DPAPI retiradas; Pages CD y auditoría HTTP 200. [Evidencia](../../evaluacion/evidencias/026-produccion-web/P010-credenciales-retiradas.json).
2. Dashboard y observabilidad confirmados; [límites y métricas](OBSERVABILIDAD.md) registrados, sin trazabilidad distribuida completa.
3. Publicación documental expresamente autorizada; comprobar SHA, CI/CD y URL al finalizar. Informe final fuera de este cierre; 027 documenta las mejoras visuales posteriores sin alterar la evidencia 026.
4. No repetir la limpieza tras nuevas altas: el estado cero corresponde al corte de verificación registrado.

[Resultado de limpieza/reapertura](CIERRE-P010.md) · [Credenciales](../../../specs/026-preparacion-produccion-web/P010-CREDENCIALES.md).

## Credenciales

| Credencial privada | Tratamiento |
| --- | --- |
| cloudflare-production.clixml | Temporal revocado (HTTP 401); copia local retirada. |
| supabase-production-deploy.clixml | PAT temporal revocado (HTTP 401); copia retirada. Contraseña BD/JWT intactos. |
| cloudflare-pages-deploy.clixml / SecretGitHub | Conservar mientras se useCD; rotar antes de caducar. |
| JWT/secreto de mantenimiento | Conservar enWorkersSecrets ycustodia privada; no revocar para retirar unPATtemporal. |
| PostgreSQL, accesolectura,OAuth,SMTP yclaves operativas Supabase | Conservar con acceso restringido según uso; no imprimir ni eliminar como “temporales” sin clasificación. |

Ambos temporales rechazados y sus dos copias retiradas; las demás credenciales permanecen intactas. P010 no incorpora
nuevas funcionalidades, Android, cambios de seguridad indiscriminados ni costes.

## Continuidad 027 — Web

- [Especificación, tareas y aceptación](../../../specs/027-responsive-ux-rendimiento-web/tasks.md).
- [87 pruebas, 594 comprobaciones, imágenes y límites](../../../specs/027-responsive-ux-rendimiento-web/resultados.md).
- [SHA, CI/CD y comprobación pública de la publicación](https://github.com/ErwinB23/barberia_app-arquitSoft-02-Erwin/blob/main/docs/sprint3/CIERRE-027.md).

Los antecedentes 026, métricas RUM iniciales y campañas de laboratorio se conservan
como evidencia fechada. 027 no repite k6 ni modifica las 36 migraciones o el Worker.

## Continuidad 028 — confirmación segura

[Resultados](../../../specs/028-registro-confirmacion-web/resultados.md) · [Autorización y cancelación de limpieza](../../../specs/028-registro-confirmacion-web/aceptacion.md) · [Publicación, SHA y CI/CD](https://github.com/ErwinB23/barberia_app-arquitSoft-02-Erwin/blob/main/docs/sprint3/CIERRE-028.md).

No ejecutar limpieza global/selectiva ni invalidar enlaces: conservar TODOS los
datos actuales, incluida la cuenta docente y personal. P010 permanece histórico.
Registro/negocio/infraestructura conservados; solo corrección de confirmación y
plantilla española. No informe final.
