# Tareas 027

- [x] W01 Inventariar todas las rutas/familias visuales, dependencias y herramientas.
- [x] W02 Capturar baseline local a nueve anchuras; registrar hallazgos y gravedad.
- [x] W03 Navegación móvil, menú de cuenta y controles compartidos accesibles.
- [x] W04 Corregir layouts públicos/Auth y retirar diagnóstico de producción.
- [x] W05 Corregir layouts cliente, administración y profesional, modales/mapas/galería.
- [x] W06 Optimizar derivados y prioridades sin alterar originales ni composición;
  investigar estabilidad de fotos/favoritos y corregir solo causas comprobadas.
  **Cierre con limitación aceptada:** cuatro
  WebP y prioridades implementados, originales/dimensiones conservados. CLS histórico
  de favoritos no reproducido (62 px estable con consulta demorada); no declarar
  resuelto ni aplicar una corrección especulativa. Medición LCP/CLS del export con
  perfil local excluida: las guardas productivas rechazan ese perfil.
- [x] W07 Playwright posterior, interacciones/foco/overflow y comparación local.
- [x] W08 Tipos, lint, formato y regresiones pertinentes; revisión de diff/guardas.
- [x] W09 Consolidar cobertura, límites, evidencias antes/después e inicio local.
- [x] W10 Aceptación visual y funcional local confirmada por el responsable el
  01/12/2026; publicación autorizada mediante CI/CD existente. Sin navegador,
  dispositivo ni métricas añadidos a su declaración. [Registro](aceptacion.md).

Evidencia y límites: [resultados.md](resultados.md) y [resultados.json](resultados.json).
Los checks completados acreditan los estados locales allí enumerados, no todos los
estados de negocio ni una nueva aceptación funcional pública. Publicación autorizada;
la verificación de CI/CD y del sitio se registra en el [cierre de publicación](https://github.com/ErwinB23/barberia_app-arquitSoft-02-Erwin/blob/main/docs/sprint3/CIERRE-027.md).
W06 no afirma resolver el CLS histórico ni acreditar LCP/CLS nuevos.
