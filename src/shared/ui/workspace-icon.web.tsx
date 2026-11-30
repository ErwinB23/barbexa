import { UiIcon } from './ui-icon.web';
export type WorkspaceIconName =
  | 'home'
  | 'search'
  | 'calendar'
  | 'reservations'
  | 'bell'
  | 'user'
  | 'mail'
  | 'shop'
  | 'logout'
  | 'chevron'
  | 'pin'
  | 'bolt'
  | 'arrow'
  | 'menu';
export function WorkspaceIcon({ name }: { name: WorkspaceIconName }) {
  return <UiIcon name={name} />;
}
