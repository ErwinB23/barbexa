import { UiIcon } from '../../../shared/ui/ui-icon.web';
import type { ReactNode } from 'react';
import type { BookingDetail } from '../domain/types';
import { AppButton } from '../../../shared/ui/app-button';
import type { WorkspaceIconName } from '../../../shared/ui/workspace-icon.web';
import { confirmationStyles } from './booking-confirmation-web.styles';

type ConfirmationIconName =
  WorkspaceIconName | 'clock' | 'coins' | 'scissors' | 'shield' | 'flag';
function ConfirmationIcon({ name }: { name: ConfirmationIconName }) {
  return <UiIcon name={name} />;
}
function Check() {
  return <UiIcon name="success" />;
}
function Scissors() {
  return <UiIcon name="scissors" />;
}
function Row({
  icon,
  label,
  children,
}: {
  icon: ConfirmationIconName;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="bx-confirm-row">
      <ConfirmationIcon name={icon} />
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}
const soles = (minor: number) =>
  new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(
    minor / 100,
  );
export function BookingConfirmationWeb({
  detail: d,
  replayed = false,
  onOwn,
}: {
  detail: BookingDetail;
  replayed?: boolean;
  onOwn: () => void;
}) {
  const date = new Intl.DateTimeFormat('es-PE', {
    timeZone: 'America/Lima',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(d.startsAt));
  const advance = d.policySnapshot.cancellationAdvanceMin;
  return (
    <div className="bx-confirmation">
      <style>{confirmationStyles}</style>
      <div className="bx-confirm-wrap">
        <header className="bx-confirm-top">
          <div className="bx-confirm-brand" aria-label="BARBEXA">
            <span />
            <div>
              <Scissors />
              <b>BARBEXA</b>
            </div>
            <span />
          </div>
          <div className="bx-confirm-own">
            <UiIcon name="calendar" />
            <AppButton
              label="Mis reservas"
              variant="secondary"
              onPress={onOwn}
            />
          </div>
        </header>
        <section
          className="bx-confirm-success"
          aria-labelledby="booking-confirmed-title"
        >
          <div className="bx-confirm-check">
            <Check />
          </div>
          <h1 id="booking-confirmed-title">¡Reserva confirmada!</h1>
          <p>
            {replayed
              ? 'Recuperamos los datos de tu cita sin crear otra reserva.'
              : 'Tu cita ha sido registrada correctamente.'}
          </p>
          <div className="bx-confirm-banner" role="status">
            <Check />
            Tu reserva está confirmada.
          </div>
        </section>
        <div className="bx-confirm-columns">
          <section
            className="bx-confirm-card bx-confirm-details"
            aria-label="Detalle de la reserva confirmada"
          >
            <header>
              <span className="bx-confirm-shop-icon">
                <Scissors />
              </span>
              <div>
                <h2>{d.shopNameSnapshot}</h2>
                <span className="bx-confirm-badge">
                  <Check />
                  Cita confirmada
                </span>
              </div>
            </header>
            <dl>
              <Row icon="calendar" label="Fecha y hora">
                <strong>{date} · hora de Lima</strong>
              </Row>
              <Row icon="user" label="Profesional">
                <strong>{d.barberNameSnapshot}</strong>
              </Row>
              <Row icon="user" label="Cliente">
                <strong>{d.clientDisplayNameSnapshot}</strong>
              </Row>
              <Row
                icon="scissors"
                label={d.items.length > 1 ? 'Servicios' : 'Servicio'}
              >
                <div className="bx-confirm-services">
                  {d.items.map((item) => (
                    <div key={item.serviceId}>
                      <strong>{item.nameSnapshot}</strong>
                      {item.descriptionSnapshot && (
                        <small>{item.descriptionSnapshot}</small>
                      )}
                    </div>
                  ))}
                </div>
              </Row>
              <Row icon="coins" label="Total">
                <div className="bx-confirm-total">
                  <strong>{soles(d.total.amountMinor)}</strong>
                  <span>
                    <ConfirmationIcon name="clock" />
                    <span>
                      Duración<strong>{d.durationMin} minutos</strong>
                    </span>
                  </span>
                </div>
              </Row>
              <Row icon="reservations" label="Código de cita">
                <span className="bx-confirm-code">{d.id}</span>
              </Row>
            </dl>
            <p className="bx-confirm-policy-note">
              <UiIcon name="bell" />
              Antelación de cancelación de esta cita: {advance} minutos.
            </p>
          </section>
          <aside
            className="bx-confirm-sidebar"
            aria-label="Información de tu cita"
          >
            <section className="bx-confirm-card">
              <h2>
                <ConfirmationIcon name="flag" />
                Qué sigue
              </h2>
              <ol className="bx-confirm-next">
                <li>Presenta tu cita en la barbería.</li>
                <li>Consulta atención y pago.</li>
                <li>
                  Gestiona cambios desde <strong>Mis reservas</strong>.
                </li>
              </ol>
            </section>
            <section className="bx-confirm-card">
              <h2>
                <ConfirmationIcon name="shield" />
                Políticas
              </h2>
              <div className="bx-confirm-policies">
                <p>
                  <UiIcon name="calendar" />
                  <span>
                    <strong>Cancelación:</strong>{' '}
                    {advance === 0 ? (
                      'puedes solicitar la cancelación hasta el inicio de tu cita.'
                    ) : (
                      <>
                        puedes solicitar la cancelación con al menos {advance}{' '}
                        minutos de antelación.
                      </>
                    )}
                  </span>
                </p>
                <p>
                  <UiIcon name="calendar" />
                  <span>
                    <strong>Puntualidad:</strong> te recomendamos llegar a
                    tiempo para brindarte la mejor atención.
                  </span>
                </p>
              </div>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}
