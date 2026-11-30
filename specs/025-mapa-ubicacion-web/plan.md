# Plan 025

Módulo shop-location con contratos propios de coordenadas, gateway y aplicación.
MapLibre en adaptador Web importado dinámicamente (sin cargar WebGL en SSR).
Componente mapa reutiliza el adaptador; Map/Marker/ResizeObserver se destruyen.
Proveedor central Liberty oficial con alternativa Bright; CSS oficial local del paquete, no CDN JS.
Geolocalización port separable, solo invocada por botón, sin persistir coordenadas
de cliente. Google Maps URL exacta sin origen, sin geocodificar.

Tabla privada por barbería con coordenadas/revisión y recibos, RLS y ACL cerrados.
RPC JWT para configuración y comando, autoridad vigente existente; RPC comercial
autenticado comprueba publicación. No modificar contratos del catálogo existente.
Slot compartido inyectado en tarjeta Ubicación; editor en nueva ruta de gestión.
Migración aditiva CLI tras respaldo/restauración/SQL aislado/dry-run local.

Validación real de estilo/fuentes/tiles HTTP; WebGL visual corresponde al responsable.
