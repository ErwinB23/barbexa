import { UiIcon } from '../../../shared/ui/ui-icon.web';
const paths = {
  calendar: 'calendar',
  shop: 'shop',
  user: 'user',
  scissors: 'scissors',
  clock: 'clock',
  check: 'success',
  cancel: 'cancel',
  card: 'card',
  switch: 'switch',
  info: 'info',
  history: 'history',
} as const;
export function AdminAgendaIcon({ name }: { name: keyof typeof paths }) {
  return <UiIcon name={paths[name]} />;
}
export const localTime = (instant: string) =>
  new Date(instant).toLocaleTimeString('es-PE', {
    timeZone: 'America/Lima',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
export const localDay = (date: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date))
    ? new Date(`${date}T12:00:00-05:00`).toLocaleDateString('es-PE', {
        timeZone: 'America/Lima',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : 'Fecha no válida';
