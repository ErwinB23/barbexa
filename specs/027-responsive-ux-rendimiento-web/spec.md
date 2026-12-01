# 027 — Responsive, UX y rendimiento Web

Estado: implementación local y recorrido visual/funcional aceptados expresamente
por el responsable el 01/12/2026. Publicación de 027 autorizada en ambos repositorios
mediante CI/CD existente; [aceptación y límites](aceptacion.md). Base: producto
474d648; 026/P010 cerradas y CI/CD 46572529154 aprobada. Solo Web, sin Android.

## Requisitos y aceptación

- R01 Revisar rutas públicas, Auth/callbacks y pantallas de cliente, propietario y
  profesional, incluidas vistas compartidas, estados y superposiciones. Inventariar
  hallazgos por pantalla/componente y gravedad; no limitarse a errores reportados.
- R02 Verificar 320, 360, 390, 430, 768, 1024, 1280, 1440 y 1920 px. Sin overflow
  horizontal de página ni controles recortados; contenido necesario accesible.
  Tablas o carruseles pueden desplazarse dentro de una región identificada.
  No ocultar el problema globalmente con overflow hidden.
- R03 Navegación Web móvil operable por teclado/tacto, contenido y contexto
  disponibles sin cambiar permisos. Menús, formularios, botones, iconos, textos,
  columnas, modales, calendarios, mapas y galerías adaptables y consistentes.
- R04 Retirar «Ver base técnica» de producción y evitar cargar innecesariamente
  módulos de diagnóstico. Acceso local de desarrollo puede conservarse. No cambiar
  Auth, API, reglas, pagos, reservas ni seguridad para lograr una vista de prueba.
- R05 Optimizar peso/transferencia y prioridad de imágenes; mismos originales,
  dimensiones intrínsecas, proporciones, encuadre, composición e identidad visual.
  No cambiar su tamaño visual salvo adaptación responsive justificada. Conservar
  originales; derivados WebP solo si reducen peso con calidad perceptible adecuada.
  Reservar espacio para reducir saltos; no convertir QR como fotografía ni tocar
  procesamiento Storage/servidor. Fotografías de usuarios existentes no se reescriben.
- R06 Investigar login y favoritos sin atribuir causalidad a muestras pequeñas.
  Referencia RUM 026: LCP P75 992 ms/P90 3.444/P99 8.588; INP 100 % bueno, CLS
  97 % bueno; login 4.584 ms/4 observaciones, favoritos CLS 0,131/1 observación.
  Mediciones locales antes/después separadas de RUM, sin prometer valores públicos.
  Conservar cachés Map, CDN y navegador.
- R07 Mantener colores, logo, fuentes y estética; mejorar foco, teclado, lectura,
  controles táctiles, reduced-motion y estados. No rediseño integral ni función nueva.
- R08 Solo local: sin Cloud, migraciones (36), datos productivos, Worker, secretos,
  DNS, Cloudflare, UptimeRobot, tokens, servicios pagos, commits, push o despliegues.
  Evidencia 026 intacta; no informe final. No alterar datos originales locales.

## Validación

Playwright autorizado expresamente para esta especificación (sustituye la anterior
restricción de recorridos visuales), usando herramientas ya disponibles y solo
orígenes locales. Antes/después con viewport y contexto identificados, errores y
limitaciones explícitos. Pruebas focalizadas, tipos/lint/formato según archivos
afectados; no k6 ni repetición de campañas aprobadas. Aceptación visual final humana.

Constitución: capas/servidor/RLS/intencionalidad se conservan. Excepción IV/IX:
Web por decisión vigente; no se acredita Android. Estados visuales simulados, si
necesarios, se identifican y no acreditan autorización ni negocio real.
