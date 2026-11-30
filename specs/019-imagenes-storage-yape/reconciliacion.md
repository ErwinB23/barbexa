# Reconciliación de requisitos y calidad — 019

Fecha: 28/11/2026. No modifica resultados, gráficas, capturas ni matrices históricas del Sprint 2.

## Procedencia y alcance

| Fuente vigente                                                                                      | Requisito/límite original                                                                                    | Tratamiento en019                                                                                      |
| --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| [004/tasks.md](../004-mvp-reservas/tasks.md), S2-PRODUCTO                                           | Imágenes pendientes; QR centralizado en017                                                                   | 019 realiza esa dependencia, no reabre reservas ni publica fotos                                       |
| [004/spec.md](../004-mvp-reservas/spec.md), FR-019/FR-024/FR-026 y alcance posterior                | Autorización contextual; reglas compartidas y aceptación Web/Android; pruebas reales de seguridad/integridad | Reutilizar permisos, conservar motor e historial y no fingir cierre de todo el producto                |
| [006/spec.md](../006-perfil-personal/spec.md), FR-001–006                                           | Nombre/teléfono propios; sin fotografía especificada en esa entrega                                          | Solo prever extensión de avatar; no modificar perfil ni marcar fotos completas                         |
| [013/spec.md](../013-perfil-profesional-ampliado/spec.md), FR06                                     | Avatar icono; fotos excluidas expresamente de esa solicitud                                                  | Futuro target profesional; no cambiar lo aceptado ni asignar fotos ajenas                              |
| [014/spec.md](../014-detalle-barberia/spec.md), US4/FR03/estado vigente                             | Ilustraciones identificadas; imágenes reales pendientes                                                      | Futuras portada/galería con visibilidad explícita, todavía sin implementación                          |
| [017/spec.md](../017-aviso-pago-yape/spec.md) y [tarea QR abierta](../017-aviso-pago-yape/tasks.md) | QR pendiente de Storage; código3 dígitos y recepción manual ya activos                                       | Primera entrega019; tarea017 conserva pendiente hasta evidencia, sin lista de implementación duplicada |
| [Propuesta previa Yape](../011-equipo-resumen-profesional/ui-yape-web.md)                           | Bucket privado, validación real, referencias, reemplazo y recuperación                                       | Desarrollo concreto de las decisionesD01–D05 de019                                                     |

La tarea QR de017 no tiene ID propio: se identifica por su texto, sin inventar
un identificador retrospectivo. Su ejecución se centraliza en [tasks.md](tasks.md).
006/013/014 no reciben nuevos requisitos de fotografía por una inferencia de019.

## Requisitos académicos conservados

RF15: pago pendiente hasta recepción manual; RF37: configuración Yape autorizada;
RF42: autorización por usuario/recurso/barbería. RF26 (imágenes del establecimiento)
y RF30–31 (servicios/estilos) no quedan realizados por infraestructura de QR.
Fuente académica: [requisitos originales](https://github.com/ErwinB23/barberia_app-arquitSoft-02-Erwin/blob/main/docs/01-analisis-de-sistema/03-requisitos-funcionales.md),
contrastados en la copia local académica de revisión, sin modificarla.

## EQ-02 — Aislamiento entre barberías

Definición original: actor deA sustituye identificadores para gestionar datos o
imágenes deB, o publicar una reseña ligada a atención ajena. Medida: cero lecturas
privadas/modificaciones ajenas y conservar consultas públicas legítimas.
Fuente: [escenarios originales](https://github.com/ErwinB23/barberia_app-arquitSoft-02-Erwin/blob/main/docs/01-analisis-de-sistema/08-escenarios-atributos-calidad.md).

019 añadirá matriz A/B de imágenes con JWT reales, RLS/SQL y comparación de bytes,
referencias y conteos. Incluir gestión permitidaA y denegadaB, cambio de contexto,
lectura de reserva ajena, acceso directo a ambos buckets, revocación durante carga
y ausencia de rutas/bytes privados en errores. Mantener consulta comercial legítima.
Referencias de019: FR-001/006/007/013, SC-002; tareasT017/T023/T029/T036.

Estado actual de019: **sin evaluar**, diseño únicamente. El antecedente Sprint2
sigue parcial: faltan casos originales de reseñas y otros alcances no entregados.
Un QR aislado no autoriza declarar EQ02 íntegramente cumplido.

## EQ-08 — Mantenibilidad: reglas y adaptadores independientes

Medida original: cero importaciones de presentación, SDK o infraestructura en
dominio/aplicación; pruebas de componentes y regresiones acordadas aprobadas.
El procedimiento incluye sustituir un adaptador de mapas **o imágenes**, sin
exigir sustituir ambos. [Criterio original versionado](../../docs/evaluacion/evidencias/eq08/criterio-original.md).

019 añadirá sustitución del adaptador real de imágenes por uno en memoria bajo el
mismo puerto/casos, tanto cliente como servidor donde corresponda. No basta una
interfaz sin uso ni una simulación de UI. Incluir fallo de almacenamiento, carreras,
instrucciones históricas y listado automatizado de imports con cero prohibidos.
Reutilizar los casos de reservas existentes; solo ejecutar regresiones pertinentes
al cambio. Referencias: FR-016, SC-007; tareasT007/T030/T035/T036.

Estado actual de019: **sin evaluar**. Cuando exista evidencia podrá revisarse la
condición de proveedor de imágenes del EQ08 original; no acreditarla por este plan
ni exigir un módulo de mapas nuevo para aprobar artificialmente el resultado.

## Evidencia y preservación

- [Matriz Sprint2 histórica](../../docs/evaluacion/evidencias/004-reservas/k6-final/REQUISITOS-CALIDAD.md)
  e [informe EQ08 anterior](../../docs/evaluacion/evidencias/eq08/INFORME.md): intactos.
- Nueva ruta prevista: `docs/evaluacion/evidencias/019-imagenes-storage-yape/`;
  crudos/tokens/fixtures privados en `.artifacts/019-images/`, nunca publicados.
- Registrar fecha, commit base+diff local, versiones, entorno, comandos y resultado;
  diferenciar pruebas de reglas, integración real, Web y Android, y resultados pendientes.
- No repetir las campañas de lectura/mixta/k6, disponibilidad ni Playwright EQ09.
- Esta documentación no acredita cambios Cloud, rendimiento nuevo ni pagos bancarios.

## Plataformas

**Decisión posterior29/11/2026, instrucción expresa del responsable**: solo Web;
Android y su preparación aplazados. Aceptación manual por el responsable y tests
automáticos de reglas/integración por riesgo. Esta instrucción sustituye el gate
conjunto para la etapa vigente, sin acreditar Android ni modificar silenciosamente
el escenario original. El párrafo siguiente se conserva como antecedente.

Constitución2.0.0 IV/IX exige Web/Android desde003. «Futura adaptación Android» se
interpreta como infraestructura extensible y prioridad Web, sin borrar ese gate.
El plan incluye adaptadores y verificación Android; si se entrega primero Web,
019 queda parcial hasta aceptar Android. No se cambia la Constitución.
