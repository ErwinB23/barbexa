# 026 — Datos y estados operativos

No se propone un nuevo modelo de negocio. Se reutilizan las26 migracionesCloud y las10aditivas locales019–025. Usuario es propietario de fotografía personal; barbería de QR/portada/identidad/galería. Favorito/reseña conservan propiedad y referencias existentes. No modificar esas relaciones por el despliegue.

Manifiesto privado de respaldo: destino,fecha,versiones/hashes,esquema/roles/permisos/historial,conteos y huellas protegidas,objetos(bucket/key/tamaño/hash),configuración recuperable yresultado de ensayo. Credenciales fuera del manifiesto público. Metadatos Auth/Storage no sustituyen bytes de archivos.

Estados de publicación: preparado → ensayado → autorizado → BDcompatible → Edgecompatible → frontendpublicado → verificado. Un fallo no avanza; mantiene la versión previa compatible y evidencia. Estados de imágenes/leases/recibos/tombstones son los existentes019; no introducir otra cola.
