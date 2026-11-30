# 022 — Galería de barbería Web

Una galería independiente de la portada, hasta 12 fotografías por establecimiento.
Solo propietarios y administradores vigentes gestionan; el cliente autenticado lee
en el contexto comercial publicado/pausado existente. Buckets privados, sin acceso
por usuario/activo arbitrario. Cada entrada y su posición pertenecen a la barbería.

- G1: pestaña Galería después de Pagos y reglas, sin rediseñar otras pestañas.
  Selección individual/múltiple, vista previa, estado individual, reintento,
  retirada y orden por arrastre o botones; persistencia tras recargar.
- G2: cargas secuenciales independientes, con recibos. Un fallo conserva las
  entradas ya guardadas. Conflictos requieren actualizar y reintentar explícitamente.
- G3: galería compacta entre Barberos disponibles y Reseñas de clientes, oculta
  si está vacía. Carrusel continuo hacia la izquierda, controles, pausa al enfocar,
  pasar el cursor o interactuar; desplazamiento táctil y movimiento reducido.
  Una sola foto permanece estática.
- G4: visor modal centrado de tamaño moderado, imagen completa, transiciones
  de apertura/cierre, anterior/siguiente, Escape, flechas, clic exterior,
  foco contenido y restaurado. Sin paquetes nuevos ni recorridos automatizados.
- G5: PNG/JPEG/WebP estáticos reales, entrada hasta 5 MiB / 4.194.304 píxeles /
  lados 128–4096. Autoorientar, eliminar metadatos, conservar proporciones,
  sin recortar ni ampliar; WebP calidad 80, caja 1280×1280, salida hasta 1 MiB.
  Presupuestos actuales del worker conservados y medidos antes de aplicar SQL.

Solo local y Web. Conservar 019/020/021, datos originales, evidencias y volúmenes.
Sin Cloud, OAuth, Resend, k6, Android, reset, staging, commits ni push.

Aceptación técnica: límites/formatos, autorización y revocación, contexto comercial,
referencias y limpieza, recibos, CAS, orden completo sin duplicados, aislamiento,
fallo parcial de lotes, regresión QR/fotos/portada. Aceptación visual del responsable.
