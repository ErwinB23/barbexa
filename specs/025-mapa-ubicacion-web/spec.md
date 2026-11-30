# 025 — Mapa y ubicación Web

- P001: dirección pública existente como única fuente; ubicación pertenece a barbería.
- P002: MapLibre GL JS/OpenFreeMap Liberty sin clave (refinamiento visual autorizado;
  Bright como alternativa de carga), configuración central,
  atribución OSM/OpenMapTiles, carga/error y liberación de mapa/marker/observadores.
- P003: coordenadas conjuntas, finitas y dentro de rangos; guardado/retirada solo
  propietario/administrador vigente; lectura comercial solo publicada/pausada.
  Revisión esperada evita sobrescritura; idempotencia permite reintentar sin duplicar.
- P004: pestaña «Mapa y ubicación» tras Galería; clic/arrastre de punto,
  geolocalización únicamente voluntaria y como propuesta, guardar/cancelar/retirar.
  Vista inicial global sin marcador si no hay ubicación; nunca coordenadas ficticias.
- P005: tarjeta Ubicación existente conserva dirección/dimensiones; preview real
  solo con coordenadas, modal accesible con cierre Escape/fondo/restauración foco,
  controles y Cómo llegar con destino exacto Google Maps, sin origen personal.
- P006: pruebas núcleo/SQL/HTTP/componentes y controles; aceptación visual manual.

Solo Web/local. Sin cambios a Explorar, reservas, fotografías, galería, favoritos,
reseñas, pagos, Cloud, Android, OAuth/Resend/k6, commits/push ni datos originales.
