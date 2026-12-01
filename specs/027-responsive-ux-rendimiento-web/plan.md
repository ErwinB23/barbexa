# Plan 027

1. Inventario de rutas, familias CSS, controles e imágenes. Captura antes de cambios
   con Playwright reutilizado, nueve anchuras y cuentas sintéticas locales existentes.
2. Corregir desde WebSurface/tokens/AccountShell y menús, sin nueva librería UI.
   Media queries por espacio útil; minmax(0,1fr), wrapping y scrolling localizado.
   Mantener escala/encuadre de escritorio; integrar ajustes específicos por pantalla
   solo donde la raíz no resuelva el problema.
3. Generar derivados de assets locales sin modificar originales ni dimensiones.
   Usar codificador disponible, comparar bytes/dimensiones/calidad y guardar hashes.
   Mantener fallback; prioridad alta solo LCP visible y espacio reservado para fotos.
4. Separar diagnóstico del módulo productivo mediante carga condicional verificable.
5. Playwright para regresión de layout/foco/menús y mediciones locales comparables;
   sin carga, correos ni escrituras de negocio. Reservas/pagos por lectura; cuando un
   estado no exista, usar fixture de presentación marcado como simulación.
6. Controles focalizados, inventario final y recorrido humano único. Sin publicación.

Puertos/adaptadores/backend no cambian; no migración ni contratos nuevos. Desarrollo
en main sin staging; antecedentes de 026 conservados. Assets generados no sustituyen
originales. Evidencias nuevas en .artifacts/027-web y resumen sanitizado en esta spec.
