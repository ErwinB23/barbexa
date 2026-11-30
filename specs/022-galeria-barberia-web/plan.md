# Plan 022

Reutilizar el ciclo de imágenes y el conversor comercial de una pasada de 021.
Añadir modo proporcional de galería, sin cambiar la transformación de portada.
Nuevo propósito `shop-gallery`, cabecera privada de revisión por barbería y
entradas privadas con activo/propósito/barbería y posición única diferible.
Máximo 12, orden completo validado y revisiones CAS bajo bloqueo del establecimiento.

Agregar/retirar/reordenar usan recibos actor/barbería/petición; las cargas se
preparan y publican una por una. Reusar el coordinador de subida y la misma cola
con protección de referencias activas. Lecturas por contexto y entrada de galería,
sin URLs públicas ni tabla accesible directamente. Misma Edge Function.

Respaldar y restaurar en PostgreSQL aislado sin red; ensayar SQL y contratos con
rollback, verificar datos, CLI/destino/dry-run, aplicar solo local. Integrar slots
de composición para la pestaña y el detalle. Carrusel con scroll nativo/RAF y
dialog modal nativo, CSS para transiciones, movimiento reducido y foco accesible.
Sin dependencias adicionales, galería limitada y URLs de objetos liberadas por sesión.
