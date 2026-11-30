# 021 — Fotografía principal de barbería Web

29/11/2026. Implementación autorizada exclusivamente local. Una fotografía por
barbería, independiente del usuario autor y de las fotos personales y QR.

- S1: propietario/administrador con autoridad vigente selecciona, previsualiza,
  guarda, recupera tras recargar, sustituye y retira en Gestión de barbería.
- S2: cliente autenticado ve la portada solo en contexto de establecimiento
  published/paused (misma visibilidad comercial vigente). Draft/withdrawn y
  identificadores ajenos no conceden lectura privada ni gestión. Bucket privado.
- S3: revisión/recibos evitan escrituras ciegas y duplicados; anterior hasta commit,
  publicación de referencia validada y limpieza identificada posterior.
- S4: catálogo y detalle usan imagen persistida; si falta/falla permanece alternativa
  explícita. Sin rediseño, galerías, Android, Cloud o fotografías personales nuevas.

Procesamiento: entrada estática PNG/JPEG/WebP de 128–4096 por lado, ≤4.194.304 píxeles
y 5 MiB. Orientar, recortar al centro 16:9 y reducir sin ampliar hasta 1280×720; WebP
calidad 80, sin metadatos, salida≤1MiB. Vista previa y explicación del recorte.
Presupuestos worker: 256 MiB / CPU 2 s conservados, verificar antes de migrar.

Aceptación: permisos A/B, revocación, persistencia/sustitución/retiro, recuperación
de respuesta perdida, limpieza respetando referencias QR/personales/portada y
regresiones pertinentes. Aceptación visual por el responsable, sin Playwright.

## Ampliación — Identidad visual

Dos recursos independientes por barbería: portada existente `shop-cover`, sin
cambiar contratos ni recorte16:9; nuevo perfil `shop-profile`, distinto de cuenta,
profesional y galería. Misma autorización vigente y lectura comercial contextual.

- S5: tarjeta Identidad visual en Barbería, portada/perfil lado a lado en
  escritorio y verticales en pantallas pequeñas; controles, revisión e indicadores
  independientes. Sin nueva pestaña ni rediseñar el resto.
- S6: perfil cuadrado hasta512×512, ajuste proporcional sin ampliar ni recortar,
  margen transparente centrado y WebP sin pérdida. Se conserva todo el logo;
  entrada estática y límites de019, salida hasta1MiB. Verificar conversión/presupuesto.
- S7: perfil sustituye solo las tijeras del recuadro de cabecera, conservando
  nombre/dimensiones. Imagen completa con contain; tijeras si falta/falla. La
  portada conserva su alternativa. Probar las cuatro combinaciones y persistencia,
  sustitución/retirada independientes, autorizaciones, recibos, GC y regresiones.

Solo local/Web, sin Cloud, Android, Playwright, dependencias nuevas, commits/push.

Ajuste visual aprobado: el perfil ocupa el recuadro completo de cabecera con contain,
sin nombre dentro. El nombre se conserva en la cabecera exterior y las tijeras
permanecen como alternativa. Sustituye solo la ubicación anterior del nombre.

Corrección posterior aprobada: rellenar el recuadro con recorte visual centrado
(cover), quitando primero márgenes transparentes de la representación descargada.
Sustituye contain del ajuste anterior. No cambia el archivo persistido ni su editor.
