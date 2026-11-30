import { UiIcon } from './ui-icon.web';
export function SiteIcon({
  name,
}: {
  name: 'calendar' | 'user' | 'scissors' | 'phone';
}) {
  return <UiIcon name={name} />;
}
