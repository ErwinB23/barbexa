import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { Link } from 'expo-router';
import { WebSurface } from '../../../shared/ui/web-surface';
import type { AccountShell as SharedAccountShell } from './account-shell';
import { BarbexaBrand } from '../../../shared/ui/barbexa-brand.web';
import { privateWorkspaceStyles } from '../../../shared/ui/private-workspace.styles';
import {
  WorkspaceIcon,
  type WorkspaceIconName,
} from '../../../shared/ui/workspace-icon.web';
import { UserMenu } from './user-menu.web';
import { workspaceAccess, type WorkspaceAuthority } from './workspace-access';
import { UnreadBadge } from '../../../shared/ui/unread-badge.web';
import { UiIcon } from '../../../shared/ui/ui-icon.web';

export { authenticationStackOptions } from './account-stack-options';
export const accountStackOptions = {
  headerShown: false,
  contentStyle: { backgroundColor: 'transparent' },
};

const links = [
  { href: '/account', label: 'Inicio', icon: 'home' },
  {
    href: '/account?view=explore',
    label: 'Explorar barberías',
    icon: 'search',
  },
  { href: '/my-reservations', label: 'Mis reservas', icon: 'reservations' },
  { href: '/account?view=notices', label: 'Notificaciones', icon: 'bell' },
] as const;

export function AccountShell({
  state,
  path,
  children,
  view = 'home',
  onSignOut,
  authority,
  unreadNotifications = 0,
}: ComponentProps<typeof SharedAccountShell> & {
  view?: string;
  onSignOut?: () => Promise<void>;
  authority?: WorkspaceAuthority;
  unreadNotifications?: number;
}) {
  const [navigationOpen, setNavigationOpen] = useState(false);
  const rail = useRef<HTMLElement>(null);
  const navigationTrigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!navigationOpen) return;
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !rail.current?.contains(event.target))
        setNavigationOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setNavigationOpen(false);
        navigationTrigger.current?.focus();
      }
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [navigationOpen]);
  const selected =
    state.kind === 'ready' && state.context.kind === 'selected'
      ? state.context
      : null;
  const access = workspaceAccess(state, authority);
  const administrator = access.administrator;
  const active = (href: string) =>
    (path === '/account'
      ? href ===
        (view === 'explore' || view === 'shop'
          ? '/account?view=explore'
          : view === 'notices'
            ? '/account?view=notices'
            : view === 'profile'
              ? ''
              : '/account')
      : path === href) ||
    (href === '/barbershop-admin' &&
      ['/services', '/schedules', '/gallery'].includes(path)) ||
    (href === '/staff' && !administrator && path === '/schedules')
      ? ('page' as const)
      : undefined;
  return (
    <WebSurface kind="workspace">
      <style>{privateWorkspaceStyles}</style>
      <div
        className={`bx-workspace bx-private${path !== '/account' ? ' bx-private--inner' : ''}`}
      >
        {state.kind === 'ready' && (
          <aside className="bx-rail" ref={rail}>
            <Link
              href="/account"
              className="bx-brand"
              aria-label="Barbexa, Inicio privado"
            >
              <BarbexaBrand />
            </Link>
            <button
              ref={navigationTrigger}
              type="button"
              className="bx-mobile-navigation-trigger"
              aria-label="Menú principal"
              aria-expanded={navigationOpen}
              aria-controls="bx-private-navigation"
              onClick={() => setNavigationOpen(!navigationOpen)}
            >
              <UiIcon name={navigationOpen ? 'close' : 'menu'} />
            </button>
            <div
              id="bx-private-navigation"
              className="bx-rail-navigation"
              data-open={navigationOpen}
              onClick={(event) => {
                if ((event.target as HTMLElement).closest('a')) {
                  setNavigationOpen(false);
                  if (window.matchMedia('(max-width: 52rem)').matches)
                    navigationTrigger.current?.focus({ preventScroll: true });
                }
              }}
            >
              <nav
                aria-label="Mi cuenta y reservas"
                onClick={() => setNavigationOpen(false)}
              >
                {links.map(({ href, label, icon }) => (
                  <Link
                    key={href}
                    href={href}
                    aria-current={active(href)}
                    onPress={
                      active(href) === 'page'
                        ? (event) => event.preventDefault()
                        : undefined
                    }
                  >
                    <WorkspaceIcon name={icon as WorkspaceIconName} />
                    <span>{label}</span>
                    {icon === 'bell' && (
                      <UnreadBadge count={unreadNotifications} />
                    )}
                  </Link>
                ))}
              </nav>
              {selected && (
                <div className="bx-rail-context">
                  <span>Barbería actual</span>
                  <strong>
                    {selected?.barbershop?.name ??
                      (selected
                        ? 'Barbería seleccionada'
                        : 'Sin barbería seleccionada')}
                  </strong>
                  {selected && (
                    <span>
                      {authority
                        ? {
                            owner: 'Administrador principal',
                            secondary: 'Administrador secundario',
                            barber: 'Barbero',
                            unregularized:
                              'Propiedad pendiente de regularización',
                            unavailable: 'Verificando facultades',
                          }[access.capacity ?? 'unavailable']
                        : administrator
                          ? 'Administrador'
                          : 'Barbero'}
                    </span>
                  )}
                  <Link href="/context">Cambiar barbería</Link>
                </div>
              )}
            </div>
          </aside>
        )}
        {state.kind === 'ready' && (
          <div className="bx-private-profile">
            <UserMenu
              name={state.profile?.displayName ?? 'Usuario'}
              access={access}
              contextKey={`${state.identity?.userId ?? ''}:${selected?.context.membershipId ?? ''}:${path}:${view}`}
              onSignOut={onSignOut}
            />
          </div>
        )}
        <main className="bx-main">{children}</main>
      </div>
    </WebSurface>
  );
}
