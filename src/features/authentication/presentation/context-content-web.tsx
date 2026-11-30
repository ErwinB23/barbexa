import { UiIcon } from '../../../shared/ui/ui-icon.web';
import type { ContextState } from '../domain/session-state';
import { AppButton } from '../../../shared/ui/app-button';
import { WorkspaceIcon } from '../../../shared/ui/workspace-icon.web';
import { contextContentStyles } from './context-content-web.styles';

const roleLabel = {
  administrator: 'Administrador',
  barber: 'Barbero',
} as const;
function ContextIcon({
  name,
}: {
  name: 'shield' | 'switch' | 'refresh' | 'scissors';
}) {
  const icons = {
    shield: 'shield',
    switch: 'switch',
    refresh: 'refresh',
    scissors: 'scissors',
  } as const;
  return <UiIcon name={icons[name]} />;
}
export function ContextContentWeb({
  context,
  onSelect,
  onRefresh,
  onChoose,
  onAccount,
  onAgenda,
  title = 'Tus barberías',
  description = 'Selecciona dónde vas a trabajar. Tus permisos se mantienen separados en cada barbería.',
}: {
  context: ContextState;
  onSelect: (id: string) => void;
  onRefresh: () => void;
  onChoose: () => void;
  onAccount: () => void;
  onAgenda?: () => void;
  title?: string;
  description?: string;
}) {
  return (
    <div className="bx-context-page">
      <style>{contextContentStyles}</style>
      <header className="bx-context-heading">
        <h1>{title}</h1>
        <p>{description}</p>
      </header>
      {context.kind === 'selected' ? (
        <>
          <section
            className="bx-context-shop"
            aria-label="Barbería seleccionada"
          >
            <span className="bx-context-shop-icon">
              <WorkspaceIcon name="shop" />
            </span>
            <div className="bx-context-shop-details">
              <h2>{context.barbershop?.name ?? 'Barbería seleccionada'}</h2>
              <span className="bx-context-role">
                <ContextIcon name="shield" />
                {roleLabel[context.context.role]}
              </span>
              <p>Este permiso corresponde únicamente a esta barbería.</p>
            </div>
            <div className="bx-context-pole" aria-hidden="true">
              <i />
              <span />
            </div>
          </section>
          {context.context.role === 'administrator' && onAgenda && (
            <section
              className="bx-context-agenda"
              aria-labelledby="context-agenda-title"
            >
              <span className="bx-context-info-icon">
                <WorkspaceIcon name="calendar" />
              </span>
              <div>
                <span className="bx-context-eyebrow">RESERVAS DEL EQUIPO</span>
                <h2 id="context-agenda-title">Agenda de esta barbería</h2>
                <p>
                  Consulta las reservas de{' '}
                  {context.barbershop?.name ?? 'esta barbería'}, agrupadas por
                  profesional. Revisa la fecha, la atención y el pago de cada
                  cita.
                </p>
              </div>
              <AppButton
                label={`Ver agenda de ${context.barbershop?.name ?? 'esta barbería'}`}
                onPress={onAgenda}
              />
            </section>
          )}
          <div className="bx-context-info-grid">
            <section
              className="bx-context-info"
              aria-labelledby="context-access-title"
            >
              <span className="bx-context-info-icon">
                <ContextIcon name="shield" />
              </span>
              <div>
                <h2 id="context-access-title">Estado de acceso</h2>
                <ul>
                  <li>Permisos activos</li>
                  <li>Rol: {roleLabel[context.context.role]}</li>
                  <li>Acceso exclusivo a esta barbería</li>
                </ul>
              </div>
            </section>
            <section
              className="bx-context-info"
              aria-labelledby="context-management-title"
            >
              <span className="bx-context-info-icon">
                <WorkspaceIcon name="shop" />
              </span>
              <div>
                <h2 id="context-management-title">Gestión de barberías</h2>
                <p>
                  Cambia a otra barbería o actualiza la lista para ver los
                  accesos más recientes.
                </p>
              </div>
            </section>
          </div>
        </>
      ) : context.kind === 'choosing' ? (
        <section
          className="bx-context-choice"
          aria-label="Barberías disponibles"
        >
          <p>Elige una barbería. Tu rol puede ser diferente en cada una.</p>
          <div className="bx-context-choice-grid">
            {context.memberships.map((member) => {
              const shop = context.barbershops?.find(
                (v) => v.id === member.barbershopId,
              );
              return shop ? (
                <article className="bx-context-option" key={member.id}>
                  <WorkspaceIcon name="shop" />
                  <h2>{shop.name}</h2>
                  <p>{roleLabel[member.role]}</p>
                  <AppButton
                    variant="secondary"
                    label={`Elegir ${shop.name} (${roleLabel[member.role]})`}
                    onPress={() => onSelect(shop.id)}
                  />
                </article>
              ) : null;
            })}
          </div>
        </section>
      ) : (
        <div
          className={`bx-context-message${context.kind === 'error' ? ' bx-context-message--error' : ''}`}
          role={context.kind === 'error' ? 'alert' : 'status'}
        >
          <WorkspaceIcon name="shop" />
          <p>
            {context.kind === 'resolving'
              ? 'Comprobando membresías y acceso…'
              : context.kind === 'none'
                ? 'No tienes membresías activas autorizadas. Tu cuenta sigue siendo válida.'
                : context.error === 'network-unavailable'
                  ? 'No pudimos comprobar la conexión. Reintenta sin usar permisos guardados.'
                  : 'No se pudo acceder a la barbería. Actualiza tus membresías; tu sesión sigue activa.'}
          </p>
        </div>
      )}
      <div className="bx-context-divider" aria-hidden="true">
        <ContextIcon name="scissors" />
      </div>
      <div className="bx-context-actions">
        {context.kind === 'selected' && (
          <div className="bx-context-action">
            <ContextIcon name="switch" />
            <AppButton label="Cambiar de barbería" onPress={onChoose} />
          </div>
        )}
        <div className="bx-context-action bx-context-action--secondary">
          <ContextIcon name="refresh" />
          <AppButton
            label="Actualizar barberías"
            variant="secondary"
            onPress={onRefresh}
            disabled={context.kind === 'resolving'}
          />
        </div>
      </div>
      <div className="bx-context-return">
        <WorkspaceIcon name="user" />
        <AppButton
          label="Volver a mi cuenta"
          variant="ghost"
          onPress={onAccount}
        />
      </div>
    </div>
  );
}
