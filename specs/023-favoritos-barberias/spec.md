# 023 — Favoritos de barberías Web

Cuenta autenticada conserva referencias propias a barberías en PostgreSQL. Solo
se agrega una barbería publicada; al retirarla se elimina su relación. No duplicados.
Las que dejan de ser visibles se ocultan de la lista, conservando la referencia
para recuperar visibilidad si vuelven a publicarse. Las pausadas ya guardadas se
presentan como pausadas, igual que el catálogo; no se pueden agregar estando pausadas.

- F1: corazón a la izquierda de Reservar, relleno según estado, carga/error,
  etiquetas accesibles, cambio inmediato y animación reducida cuando corresponda.
- F2: Tus barberías favoritas en Inicio entre recomendaciones y movimientos,
  inicialmente plegada, accesible con teclado y transición; usa exactamente la
  misma tarjeta extraída de recomendaciones. Vacío honesto y enlace a Explorar.
- F3: persistencia al recargar y cambiar sesión, corazón/lista sincronizados,
  doble pulsación coalescida y operación pendiente recuperable por recibo.
- F4: identidad de JWT, RLS/ACL, perfil confirmado y aislamiento entre usuarios;
  no identificadores de cuenta del cliente. Ignorar respuestas de sesiones anteriores.

Solo Web/local; sin Cloud, OAuth, Resend, k6, Android, Playwright, reset,
eliminación de volúmenes, cambios originales o migraciones anteriores, commits/push.
