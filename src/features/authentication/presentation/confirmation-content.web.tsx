import type { SessionView } from '../domain/session-state';
import { AuthWebShell, navigate } from './auth-web-shell';
import { LoginIcon } from './login-icons.web';

const styles = `
.ab-confirmation{display:grid;gap:20px;color:#34281d;}
.ab-confirmation h1{font-size:clamp(24px,3vw,32px);line-height:1.2;margin:0;text-align:center;letter-spacing:-.03em;}
.ab-confirmation p{font-size:14px;line-height:1.7;margin:0;color:#6b5b49;}
.ab-confirmation-icon{display:grid;place-items:center;width:64px;height:64px;margin:0 auto;border:1px solid #d6b477;border-radius:50%;background:#f8ecd7;color:#85541b;font-size:28px;}
.ab-confirmation-icon svg{width:28px;height:28px;}
.ab-confirmation-status{padding:16px;border:1px solid #e4d2b6;border-radius:12px;background:#fffcf7;min-height:112px;display:grid;align-content:center;gap:8px;}
.ab-confirmation .ab-confirmation-error{color:#96392c;background:#fff0e8;border:1px solid #ebc9bd;padding:12px;border-radius:10px;}
.ab-confirmation-actions{display:grid;gap:12px;}
.ab-confirmation-actions a,.ab-confirmation-actions button{box-sizing:border-box;display:flex;align-items:center;justify-content:center;text-decoration:none;min-height:46px;padding:12px 18px;border:1px solid #c9a46f;border-radius:10px;font:inherit;font-size:14px;font-weight:600;cursor:pointer;background:#fffaf3;color:#704a1c;text-align:center;}
.ab-confirmation-actions .is-primary{background:linear-gradient(110deg,#ac7d32,#805018);color:#fff;border-color:#976924;}
.ab-confirmation :is(a,button):focus-visible{outline:3px solid #a97b35;outline-offset:3px;}
.ab-confirmation .ab-confirmation-note{font-size:12px;text-align:center;}
@media(max-width:480px){.ab-confirmation{gap:16px;}.ab-confirmation-status{padding:13px;}}
`;

export function WebConfirmationContent({
  state,
  error,
  canRetryProfile,
  onRetry,
  onHome,
}: {
  state: SessionView;
  error: string | null;
  canRetryProfile: boolean;
  onRetry: () => void;
  onHome: () => void;
}) {
  const busy = state.kind === 'resolving' || state.kind === 'oauth-pending';
  const missing = state.kind === 'profile-required';
  const failed = !!error || state.kind === 'retryable-error';
  return (
    <AuthWebShell
      titleId="confirmation-title"
      onHome={onHome}
      variant="recovery"
      styles={styles}
    >
      <div className="ab-confirmation">
        <span className="ab-confirmation-icon" aria-hidden="true">
          <LoginIcon name="mail" />
        </span>
        <h1 id="confirmation-title">Confirma tu cuenta</h1>
        <div
          className="ab-confirmation-status"
          role="status"
          aria-live="polite"
          aria-atomic="true"
        >
          {busy ? (
            <>
              <strong>Verificando tu acceso…</strong>
              <p>Estamos comprobando el correo y preparando tu inicio.</p>
            </>
          ) : missing ? (
            <>
              <strong>Tu correo está confirmado</strong>
              <p>
                No pudimos recuperar todos los datos del registro. Vuelve a
                iniciar sesión para continuar de forma segura.
              </p>
            </>
          ) : failed ? (
            <>
              <strong>Continuemos de forma segura</strong>
              <p>
                Si abriste el enlace en otro navegador o dispositivo, inicia
                sesión con el correo y contraseña de tu registro. Si sigue
                pendiente de confirmación, abre el enlace en el navegador donde
                creaste tu cuenta.
              </p>
            </>
          ) : (
            <>
              <strong>Revisa tu correo electrónico</strong>
              <p>
                Pulsa «Confirmar mi cuenta» en el mensaje de BARBEXA. Al
                verificarlo, prepararemos tu perfil y te llevaremos al inicio.
              </p>
            </>
          )}
        </div>
        {error && (
          <p className="ab-confirmation-error" role="alert">
            {error}
          </p>
        )}
        <div className="ab-confirmation-actions">
          {canRetryProfile && !busy && (
            <button type="button" onClick={onRetry}>
              Reintentar acceso
            </button>
          )}
          <a className="is-primary" href="/sign-in">
            Ir a iniciar sesión
          </a>
          <a href="/" onClick={(e) => navigate(e, onHome)}>
            Volver al inicio
          </a>
        </div>
        <p className="ab-confirmation-note">
          Para entrar automáticamente, abre el enlace en el mismo navegador y
          dispositivo donde te registraste. Revisa también la carpeta de spam.
        </p>
      </div>
    </AuthWebShell>
  );
}
