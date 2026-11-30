# 025 — Mapa y ubicación Web local

29/11/2026 Lima. Implementación técnica; aceptación visual pendiente.

Refinamiento posterior autorizado: Liberty reemplaza Positron; Bright queda como
alternativa de carga inicial. Comparación de estilos oficiales por HTTP200: Liberty
111 capas, paleta de parques verdes/agua azul y vías cálidas; Bright119 capas,
alternativa igualmente compatible. Selección por definición cartográfica, sin
recorrido visual del agente. Atribución nativa de la fuente (todos los créditos)
sin customAttribution duplicada; selectores de acciones del modal limitados a
header/footer, controles aislados con iconos SVG originales, sin cambiar dimensiones.
10pruebas focalizadas aprobadas; tipos/lint/formato correctos. Sin cambios de datos
ni reglas funcionales. Aceptación visual sigue pendiente.

## Cambios

- Nueva pestaña «Mapa y ubicación» tras Galería, editor de clic/arrastre,
  propuesta voluntaria del navegador, cancelar/guardar/retirar y coordenadas.
  Dirección leída de la configuración existente, sin segundo campo.
- Tarjeta Ubicación conserva título, dirección y recuadro de 86 px; con coordenadas
  muestra mapa/marker y abre visor nativo dialog. Sin punto conserva la presentación
  anterior. Modal con cierre Escape/fondo/botón, transición reducida si corresponde,
  restauración de foco y Google Maps con destino exacto sin origen del cliente.
- Módulo `src/features/shop-location/`, puerto de geolocalización y gateway;
  motor Web inyectado desde composición, núcleo independiente. Slot compartido
  `shop-location-context.tsx`, ruta location, integración de navegación administrativa
  y tarjeta pública, sin cambios a catálogo/Explorar ni contratos de reservas.
- MapLibre GL JS **6.20.0**, licencia BSD-3-Clause, compatible con Node/TypeScript
  utilizados. Importación dinámica; Map/Marker/ResizeObserver liberados al desmontar.
  Worker y CSS oficiales copiados sin cambios en `public/vendor/`, hash comparado
  con paquete fijado y licencia conservada. Sin CDN JS ni API key/facturación.
  Configuración central en `map-provider.web.ts`. Atribución visible conservada.

Proveedor según [guía oficial OpenFreeMap](https://openfreemap.org/quick_start/)
y [MapLibre](https://maplibre.org/maplibre-gl-js/docs/).
Estilo oficial `https://tiles.openfreemap.org/styles/positron`: HTTP200, fuente200
y tesela vectorial real200/83568 bytes comprobados. Esto verifica acceso a recursos,
no sustituye la aceptación visual WebGL en el navegador del responsable.

## Persistencia y seguridad

Migración CLI3.1.0 `20261130014942_shop_location.sql`, marca UTC, aplicada solo a
127.0.0.1:54422: **36 migraciones**. Tablas privadas `shop_locations` y
`location_operations`, RLS/ACL sin escrituras directas. Coordenadas conjuntas,
rangos/finitud, pertenencia a barbería, revisión e idempotencia. Autoridad actual
mediante `authority_lock/assert`; JWT, lectura comercial publicada/pausada.
No coordenadas personales de clientes, geocodificación ni consultas a Waze.

Respaldo lógico/roles privado con manifiesto, restauración exacta, contratos SQL
con rollback, verificación original y dry-run antes de aplicar localmente.
El primer intento de restaurar esperó insuficientemente al arranque de PostgreSQL:
falló antes de conectarse; tras `pg_isready`, restauración íntegra acreditada.
Todas las filas originales de 53 tablas conservadas y **46 reservas** intactas.
Auth excluido de huellas posteriores por sesiones sintéticas; notificaciones
conservan su read_at si el usuario las consulta durante el trabajo.
Clon de ensayo detenido, volumen preservado; habitual activo, k6 intacto.

## Verificación

- Runner: **616/616**, 100% líneas/funciones y 93,99% ramas globales del núcleo.
- Regresiones de componentes: **41/41** (reservas, identidad, favoritos, reseñas,
  ubicación). Pruebas aisladas sin WebGL real: ciclo de vida, ausencia de marcador
  ficticio, cierre repetido, Escape/fondo/foco, enlace exacto y geolocalización
  concedida/denegada. No Playwright ni recorrido manual del agente.
- Contrato `tests/integration/location/location.local.sql` ensayado con rollback:
  permisos, rangos, NaN, pareja nula, reemplazo, retirada, CAS/recibos y visibilidad.
- HTTP real local: **5 grupos aprobados**, Auth sintético, persistencia entre
  sesiones, idempotencia concurrente, lectura comercial, autoridad entre tenants,
  anonimato, borrador, identidad manipulada, respuesta perdida tras commit real,
  edición obsoleta y retirada. No se sobrescribió ubicación existente; punto de
  prueba retirado. Recibos y fila sintética nula conservados.
- Tipos/lint/formato/arquitectura/OpenAPI y exportación Web aprobados.

Crudos privados `.artifacts/025-location/`; HTTP:
`http/9e04a7ae-0acf-4211-8fc9-64959c6c6ec9/result.json`.
No publicar backups, configuraciones ni sesiones.

## Inicio y aceptación manual

Desde la raíz del proyecto en PowerShell, utilizar el iniciador local existente:

```powershell
& .\.artifacts\local-prestorage\INICIAR-WEB-LOCAL.ps1
```

Si Metro ya está iniciado con ese perfil, recargar la Web; no iniciar otra instancia.

1. Administración → Mapa y ubicación: comprobar la dirección existente.
2. Seleccionar punto manualmente, cancelar, volver a seleccionar y guardar; recargar.
3. Pulsar Usar mi ubicación actual: conceder o denegar; comprobar que nada se guarda
   hasta confirmar. Corregir punto con clic/arrastre.
4. Abrir una barbería publicada como cliente: verificar preview compacto y marcador.
5. Abrir/cerrar visor varias veces, Escape/fondo/botón, zoom, foco y Cómo llegar.
6. Retirar ubicación y guardar: debe reaparecer la alternativa sin marcador inventado.

Sin Cloud, despliegue, Android, k6, OAuth/Resend, commits/push ni datos originales alterados.
