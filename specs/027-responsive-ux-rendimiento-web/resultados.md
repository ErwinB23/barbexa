# 027 — Resultado del bloque local

Implementación sobre 474d648. **Aceptación visual y funcional local confirmada por
el responsable el 01/12/2026; publicación autorizada.** [Registro](aceptacion.md).
Este documento conserva el resultado del laboratorio; CI/CD, SHA y comprobaciones
públicas se registran separadamente en el [cierre de publicación](https://github.com/ErwinB23/barberia_app-arquitSoft-02-Erwin/blob/main/docs/sprint3/CIERRE-027.md).
Datos estructurados: [resultados.json](resultados.json). Evidencia original en
`.artifacts/027-web/`, separada de las campañas aprobadas de Sprint 2/3.

## Pantallas y alcance

Inventario: 28 archivos de rutas (incluye layouts/variantes) y 34 familias CSS.
Revisión estática de rutas y componentes compartidos; navegación real local con
cuentas sintéticas existentes de cliente, administrador y barbero. No nuevas cuentas.

| Familia | Vistas revisadas |
| --- | --- |
| Pública/Auth | Portada, acceso, registro, recuperación, confirmación de correo, callback sin código, nueva contraseña sin token y página inexistente |
| Cliente | Inicio, explorar, detalle de barbería, perfil, favoritos cerrados, notificaciones, reserva desde barbería, Mis reservas/detalle/consulta de atención |
| Gestión | Selector de contexto, creación, datos del negocio, equipo, servicios, horarios/cierres, pagos/reglas, galería, ubicación y agenda |
| Profesional | Resumen, perfil, horario propio y agenda, con cuenta de barbero y contexto existente |
| Superposiciones | Menú principal móvil, menú personal, calendario, select, ampliación de galería y mapa |

Anchuras: **320, 360, 390, 430, 768, 1024, 1280, 1440 y 1920 px**.
Comprobaciones adicionales de menús con 568 px de altura en teléfono. No equivalen
a una certificación de todos los estados, navegadores, zoom o plataformas nativas.

## Hallazgos y correcciones

| Gravedad / componente | Hallazgo | Corrección |
| --- | --- | --- |
| Alta / AccountShell | Navegación privada se extendía lateralmente en teléfono; contexto oculto | Disclosure móvil con todos los enlaces y contexto, Escape/foco, cierre al navegar o pulsar fuera; escritorio conserva navegación lateral |
| Media / pestañas de gestión | Icono posicionado respecto a fila más alta que su botón | Alineación/altura compartida para equipo, servicios, horarios y gestión; mínimo táctil 44 px |
| Media / WebDateInput | Calendario podía calcular altura del lado opuesto y salir del viewport | Apertura según espacio disponible real; foco sin desplazamiento automático; prueba de regresión falló antes y pasa después |
| Media / menú personal | Lista larga podía exceder altura disponible | Alto máximo con desplazamiento interno, iconos sin compresión y texto adaptable |
| Media / barbería | Nombre largo y acciones podían quedar recortados en la portada móvil | Distribución responsive de identidad/acciones y altura por contenido; encuadre adaptado solo donde necesario para conservar contenido |
| Baja / galería | Contador 6/12 se partía verticalmente | Reserva horizontal del contador y wrap del encabezado |
| Media / recursos estáticos | PNG del logo y fondos grandes, aunque ocultos en rutas retenidas | Derivados WebP, mismos originales/dimensiones; carga diferida del logo oculto, prioridad alta del fondo de acceso, fallback original |
| Baja / diagnóstico | Enlace técnico visible y módulo incluido en exportación | Enlace retirado de Web; ruta de desarrollo con importación condicional; texto y módulo ausentes de exportación local productiva |

La línea base detectó 84 combinaciones de vista/anchura con navegación fuera de
los límites (no 84 defectos independientes). Las pasadas posteriores registradas
no detectaron overflow horizontal ni errores JavaScript en los estados inspeccionados.
No se añadió overflow hidden global para ocultar contenido. Se conserva clipping
intencional de imágenes, carruseles y contenedores preexistentes.

## Imágenes y rendimiento

| Mismo recurso | Original → WebP | Dimensiones conservadas |
| --- | ---: | --- |
| Logo | 2.076.015 → 337.638 bytes | 1254×1254 |
| Fondo de acceso | 299.752 → 254.732 bytes | 1920×1080 |
| Banner privado | 437.389 → 36.668 bytes | 1405×321 |
| Decoración lateral | 194.203 → 32.260 bytes | 273×591 |

Conjunto: 3.007.359 → 661.298 bytes (**78,01 % menos**, si se solicitan los cuatro).
No es el peso total de una página. Originales idénticos a Git por comparación binaria;
alpha conservado y sin resize. Codificación WebP 0,94 con Chromium ya existente,
SSIM local 0,976–0,994; indicador técnico, no sustituto de aceptación perceptual humana.
CSS de imágenes/encuadre de escritorio conservado; dimensiones intrínsecas reservadas.
No se recomprimieron fotografías de Storage, imágenes personales ni QR.

Experimento de rendimiento del export: **excluido de la acreditación**. Se intentaron
tres contextos fríos por variante a 6 Mbit/s y 40 ms, pero la comprobación final
detectó contenido oculto y «No se pudo verificar la sesión». La causa verificable
es que `registration-runtime-provider.tsx` fuerza el entorno `production` cuando
`__DEV__` es falso; el perfil local del export no configura un backend productivo.
No se alteró esa guarda ni se conectó Cloud para completar el ensayo. Los valores
recogidos no prueban el LCP/CLS de BARBEXA funcionando y no se usan para comparar
su rendimiento. Se conservan los intentos, incluidos los 403 iniciales del servidor
temporal y la muestra anterior de acceso, identificados como no acreditados.
La reducción de bytes y la geometría se verificaron por separado; no demuestran
una mejora de LCP, RUM ni SLA. Portada y acceso sí se comprobaron con contenido
visible en el servidor local de desarrollo.

Favoritos: altura cerrada 62 px antes/después de consulta local real demorada
800 ms. El CLS histórico 0,131/una observación no quedó reproducido ni se declara
resuelto. No se modifican caché, datos ni reglas para disimular ese resultado.
Las métricas RUM originales de 026 se conservan como referencia, no como medición nueva.

## Verificaciones y reproducción

- 87 pruebas focalizadas de presentación/contratos de controles: aprobadas.
- Tipos, lint, formato de archivos afectados y checker de arquitectura: aprobados.
- Playwright: layouts por rol, 36 verificaciones de overlays, navegación con teclado,
  Escape, retorno de foco, límites del viewport e identidad geométrica del acceso.
- 594 combinaciones registradas de vista/anchura sin desbordamiento detectado;
  consulta de atención existente y favoritos comprobados adicionalmente. El control
  final vuelve a comprobar imagen WebP visible y foco tras navegar en móvil.
- Exportación Web local aprobada; sin «Ver base técnica» ni «Una base para crecer»
  en los JS productivos. No es un despliegue ni acredita Android.
- Sin cambios en Supabase/migraciones, dominios, Worker, dependencias o contratos de
  negocio. Autenticaciones sintéticas locales generan sus sesiones/timestamps normales;
  no se guardaron reservas, pagos, fotos ni otros datos de negocio.

Comandos focalizados utilizados (desde la raíz):

```powershell
npm run typecheck
npm run lint
npm run architecture:check
node --test tests/presentation/barbexa-web.test.mjs tests/presentation/web-date-input.test.mjs
node .artifacts/027-web/audit.mjs after
node .artifacts/027-web/interactions.mjs
node .artifacts/027-web/overlays.mjs
```

Los runners visuales reutilizan Chromium/Playwright ya disponibles, no dependencias
productivas. Solo admiten localhost:8081 y API 127.0.0.1:54421; proveedores externos
de mapas se bloquearon. No se acredita carga de teselas ni OAuth/correo real aquí.
No se ejecutan k6, disponibilidad ni aceptación pública nuevamente.

## Evidencias visuales locales

- Navegación: `.artifacts/027-web/before-detailed/home-320.png`,
  `.artifacts/027-web/after/home-320.png`, `interaction/menu-320.png`.
- Gestión: `before-detailed/barbershop-admin-320.png` frente a
  `after/barbershop-admin-320.png`; pestañas equipo/servicios/horarios comprobadas.
- Acceso: `before-detailed/login-1440.png` frente a `interaction/login-1440.png`.
- Cabecera de barbería: `after-shop-final/shop-final-320.png`.
- Calendario/mapa/galería: `overlays/*-320.png` y `overlays/*-1440.png`.
- Fallos iniciales y muestras inválidas siguen conservados; no sobrescriben evidencia
  aprobada de Sprint 2/3. Los datos detallados y capturas permanecen locales.

## Reproducción local y aceptación registrada

Abrir http://localhost:8081 mientras el compilador temporal de 027 esté activo.
Para iniciar desde PowerShell cuando el puerto esté libre:

```powershell
.\.artifacts\local-prestorage\INICIAR-WEB-LOCAL.ps1
```

Usar credenciales sintéticas ya existentes, consultadas privadamente en los archivos
locales habituales; no compartir sus valores. Revisar móvil/escritorio: menú/contexto,
perfil, gestión y pestañas, calendario, galería, portada y recorrido hasta el resumen
de reserva sin confirmar datos innecesarios. Comparar nitidez/logo/encuadre de los
WebP. El responsable confirmó ese recorrido; no se atribuyen navegadores o
dispositivos no especificados. La autorización de publicación es posterior a las
comprobaciones locales descritas arriba.

Límites conservados tras aceptación: CLS de favoritos no reproducido; sin nueva
medición válida de LCP/CLS ni nuevas métricas RUM acreditadas. W06 cierra la
optimización/investigación con esos límites; W10 aceptada por el responsable.
Recuperación con token válido,
estados destructivos, confirmación/pago y contenido no existente no se reejecutaron.
Unitarias previas y regresiones pertinentes se reutilizan; no se los declara aceptados
visualmente por estas capturas. No Android ni informe final. La publicación
posterior usa el CI/CD existente y no modifica backend ni configuración operativa.
