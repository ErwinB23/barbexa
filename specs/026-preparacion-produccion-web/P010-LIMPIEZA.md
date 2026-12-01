# P010 — Inventario, respaldo y propuesta de limpieza

**Resultado vigente: limpieza completada y producción reabierta.** P01 fue confirmada por el responsable como prueba de un amigo mediante Google; no requirió aviso ni espera. Las seis cuentas, los datos de negocio y 18 archivos se eliminaron por la selección autorizada. Controles y configuración originales restaurados. [Resultado final](../../docs/entrega/sprint3/CIERRE-P010.md). Los apartados siguientes conservan el procedimiento y estado histórico, no la situación actual.


**Antecedente durante la ventana:** [ventana de mantenimiento](P010-MANTENIMIENTO.md).
Registros y escrituras bloqueados, Worker suspendido y respaldo estable con6usuarios.
Una cuenta P01 puede ser externa; no eliminarla ni ejecutar el SQL antiguo hasta
resolver su finalidad y, si procede, aprobar aviso y eliminación. Ningún borrado
ejecutado ni aviso enviado. Los apartados siguientes son antecedentes fechados.

30/11/2026, America/Lima. **Limpieza autorizada; ejecución detenida antes del borrado
por una cuenta aparecida después del inventario. P010 abierta.**
El responsable confirmó que todos los datos existentes eran de pruebas y autorizó
el ensayo aislado y la excepción transaccional de los tres triggers.

Actualización: nuevo respaldo con5usuarios/5perfiles,4barberías,11reservas y18archivos;
83tablas y bytes respaldados sin variación durante la captura. Restauración y ensayo
SQL aprobados; datos/estructura/RLS/permisos coincidentes. Se repusieron únicamente
en el clon los propietarios/ACL de extensiones que pg_dump no reproduce por completo.
Storage rechazó el borrado directo de metadatos durante una simulación aislada; no
se desactivó su protección y las fases reales se reservan para las APIs soportadas.

La guarda Cloud detectó una sexta cuenta creada el30/11 a las20:49:30Lima, durante
el ensayo y después del respaldo: NEW_OR_MISSING_AUTH_USER. La transacción se
revirtió antes de DELETE o desactivar triggers; las APIs de borrado no se iniciaron.
Diagnóstico de lectura:6usuarios/6perfiles,4barberías,11reservas y estructura intacta.
Debe confirmarse la finalidad de esa cuenta antes de renovar la selección. No se
presume cubierta por la confirmación de los datos existentes anterior a su creación.
[Resultado sanitizado](../../docs/evaluacion/evidencias/026-produccion-web/P010-limpieza-resultado.json).

Los apartados siguientes conservan el inventario/procedimiento propuestos antes de
esta autorización; sus cifras iniciales no sustituyen las de la actualización anterior.
Aceptación funcional M01–M16 confirmada por el responsable. No se infiere que una
identidad personal, una barbería o un pago sean ficticios por haberse usado en una prueba.

## Inventario efectivo y selección pendiente

| Elemento | Observado | Tratamiento propuesto, sujeto a selección expresa |
| --- | ---: | --- |
| Auth / perfiles personales | 4 / 4 | Revisar U01–U04 en el inventario privado; conservar toda cuenta real o incierta. Los tres usuarios originales siguen presentes. |
| Barberías / titularidades | 4 / 4 | Revisar B01–B04; dos barberías estaban en P007 y dos son posteriores. No atribuir automáticamente las nuevas a la aceptación. |
| Membresías / perfiles profesionales | 6 / 5 | Retirar únicamente los vinculados a las cuentas/barberías seleccionadas. |
| Servicios / asignaciones / horarios profesionales | 4 / 5 / 56 | Son datos de los tenants; no confundir con estructura o catálogos esenciales globales. |
| Horarios de barberías / configuración de reservas | 42 / 4 | Retirar solo para barberías confirmadas como pruebas. |
| Reservas / ítems | 11 / 11 | Ocho reservas originales y tres posteriores; 10 confirmadas y una cancelada. Dependencias e IDs privados. |
| Registros de atención/pago | 11 | 8 efectivo y 3 Yape; estados: 4 pagados, 1 reembolsado y 6 pendientes. Son estados almacenados, no una auditoría bancaria ni prueba de transferencias reales. |
| Eventos de reserva / atención | 12 / 40 | Incluir en la selección de expedientes; conservar lo relacionado con cualquier superviviente. |
| Reportes Yape / favoritos | 3 / 1 | Incluir sus operaciones y referencias si pertenecen a la selección aprobada. |
| Reseñas / eventos de reprogramación | 0 / 0 | Ningún registro persistido al corte. No inventar reseñas, reprogramaciones ni atribución por caso manual; no sustituye la declaración del responsable. |
| Invitaciones / notificaciones | 3 / 65 | Incluir destinatarios, estados y dependencias; una invitación tiene registro privado de correo y sello de autoridad. |
| Eventos de autoridad | 5 | Historial protegido contra borrado; requiere tratamiento excepcional descrito abajo. |
| Activos / cargas / recibos de imágenes | 25 / 25 / 34 | 18 activos ready y 7 deleted; 18 cargas committed y 7 rejected. El historial no equivale a archivos existentes. |
| Referencias vigentes de imágenes | 18 | 2 personales, 2 logotipos, 2 principales, 2 QR y 10 de galería. Todas tienen activo y bytes respaldados; hashes de salida coincidentes. |
| Objetos de Storage | 18 | Todos en image-assets; 5.797.970 bytes respaldados. image-staging vacío al corte. No borrar buckets. |
| Trabajos de limpieza | 50 | 32 tombstone y 18 pending al primer corte; se conserva la evidencia del Worker operativo. No borrar una cola global sin resolver sus objetos y referencias. |
| Ubicaciones / operaciones | 2 / 2 | Coordenadas y recibos privados: retirar solo junto con los establecimientos elegidos. |

El inventario abarca las 42 tablas de negocio public/private y el recuento de las
83 tablas no de sistema de todos los esquemas, además de usuarios Auth, objetos,
buckets y 113 relaciones FK en los ámbitos revisados. Nombres, correos, coordenadas,
identificadores y rutas de objetos permanecen exclusivamente en el respaldo privado.

**No hay una identificación textual inequívoca de pruebas en las cuatro cuentas ni
en las cuatro barberías.** La propuesta privada asigna códigos U01–U04 y B01–B04 y
muestra sus dependencias. La decisión debe marcar cada código como **ELIMINAR DE
PRUEBA** o **CONSERVAR**. No basta aprobar una limpieza genérica ni un prefijo.
Si alguna entidad se conserva, se recalcula la selección antes de intervenir.

## Respaldo actualizado y verificación

Localizador privado: `.artifacts/026-production/p010-backup-location.private.json`.
Carpeta fuera de Git, bajo LocalAppData/BARBEXA/backups/026-p010-*, ACL restringida al
usuario Windows y SYSTEM. No publicar el respaldo ni el inventario identificable.

- Proyecto y Session pooler contrastados con Management API; PostgreSQL 17.11,
  TLS verify-full y consultas BEGIN READ ONLY. Las 36 versiones coinciden con los archivos.
- database.dump: **1.045.184 bytes**, formato custom, todos los esquemas y datos de
  83 tablas, incluyendo Auth, Storage, historial, funciones, relaciones, índices,
  propietarios, permisos y RLS. Roles/membresías respaldados sin contraseñas de roles.
- Configuración actual Auth y pooler cifrada mediante DPAPI. Credenciales operativas
  cifradas existentes se conservan; no se imprimieron ni incorporaron al repositorio.
- TOC legible, entrada TABLE DATA de cada tabla y decodificación completa con
  pg_restore comprobadas **sin ejecutar SQL**. SHA256 de los archivos verificado.
- Storage: descargados los bytes de los 18 objetos con autenticación de servidor,
  tamaños cotejados y manifiesto bucket/clave/SHA256 en privado. La copia SQL de
  storage.objects no se presenta como sustituto de los archivos.
- Huellas anteriores/posteriores: 82 de 83 tablas sin variaciones; únicamente cambió
  private.image_cleanup_jobs. Cotejo de filas: 18 cambios en not_before, ningún otro
  campo cambió. Compatible con mantenimiento programado de imágenes activas; no se
  detuvo el Worker ni se escribió en su cola. Las tablas de negocio, Auth y objetos
  fuera de esa cola conservaron sus huellas durante el respaldo.
- Cero índices inválidos, tablas public sin RLS, superposiciones confirmadas,
  referencias vigentes sin activo, archivos vigentes faltantes o hashes discordantes.

**Límite:** el nuevo archivo se verificó íntegro y decodificable; no se realizó una
nueva restauración. P007 acredita una restauración previa, no la restauración de
este archivo actualizado. El dump es un snapshot consistente de PostgreSQL;
Storage/configuración son capturas separadas, cotejadas con las huellas observadas.
No es copia física ni PITR. Antes de borrar, comprobar que no hubo nuevas escrituras.

## Condición técnica que debe resolverse antes de eliminar

Cloud confirma habilitados, con propietario postgres:

1. private.team_authority_events: authority_event_append_only rechaza UPDATE/DELETE.
2. public.barbershop_memberships: authority_membership_invariant comprueba propietario vigente.
3. private.barbershop_ownership: authority_ownership_invariant exige conservar propiedad válida.

Por ello, un DELETE directo en orden de FK no basta para retirar completamente
estos tenants. No se desactivó ni alteró ningún trigger, función, RLS o permiso.
shop_closure_history también está activo; schedule_exceptions tiene cero filas,
por lo que no necesita intervención para esta selección.

**Propuesta excepcional para una autorización posterior:** ensayar primero la
selección exacta en una restauración aislada del respaldo actualizado. Si todos los
datos elegidos son ficticios y el ensayo es satisfactorio, usar una transacción corta,
bloqueos y timeouts, con suspensión temporal únicamente de los tres triggers
enumerados, borrado por IDs y reactivación antes del COMMIT; verificar definiciones y
estado final idénticos. Ante cualquier fallo, ROLLBACK. No usar session_replication_role,
DISABLE TRIGGER ALL, desactivar RLS, retirar FK ni modificar migraciones históricas.
Esta excepción y el ensayo deben incluirse explícitamente en la autorización de
limpieza; no están ejecutados ni se presumen autorizados por pedir el inventario.

## Procedimiento propuesto tras la autorización específica

1. Congelar lista de IDs y supervivientes. Revalidar referencias, estado del respaldo
   y nuevas escrituras; abortar ante una entidad no inventariada o compartida incierta.
2. Coordinar una ventana sin escrituras de las cuentas seleccionadas y revocar sus
   sesiones mediante mecanismos soportados. Un access token emitido puede seguir
   vigente hasta expirar; no suponer que borrar Auth equivale a invalidación instantánea.
3. Aplicar en transacción solo la selección autorizada y su cierre de dependencias:
   referencias de imágenes, recibos, favoritos/reseñas, invitaciones/notificaciones,
   atención/pagos/eventos, ítems/reservas, servicios, horarios, profesionales y tenants.
   Resolver los tres triggers según el procedimiento ensayado y aprobado.
4. Retirar objetos concretos mediante Storage API, después de garantizar que no
   tengan referencias conservadas. No modificar storage.objects por SQL. Mantener
   staging/assets privados y sus políticas. Registrar cada objeto y resultado.
5. Resolver perfiles y dependencias antes de eliminar usuarios mediante Auth Admin
   por ID. No borrar por SQL las tablas administradas de Auth. Sus logs de seguridad
   y metadatos operativos pueden requerir conservarse según las APIs soportadas;
   no truncarlos ni prometer purga de logs de plataforma.
6. Conciliar las fases SQL, Storage y Auth, que no forman una sola transacción.
   Reanudación idempotente por manifiesto exacto; ante fallos, informar y preservar el
   respaldo. Nunca restaurar producción ni hacer rollback global automáticamente.
7. Verificar cero datos seleccionados restantes y supervivientes intactos, con las
   36 migraciones, esquema, RLS, funciones, índices, triggers, buckets y configuración
   operativa conservados. Solo entonces acreditar la limpieza y finalizar documentación.

Fuentes: [Storage: eliminación mediante API](https://supabase.com/docs/guides/storage/management/delete-objects),
[Auth Admin deleteUser](https://supabase.com/docs/reference/javascript/auth-admin-deleteuser).
