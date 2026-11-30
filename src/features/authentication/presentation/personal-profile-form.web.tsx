import { UiIcon } from '../../../shared/ui/ui-icon.web';
export interface PersonalProfileFormProps {
  displayName: string;
  phone: string;
  busy: boolean;
  error: string | null;
  onName: (value: string) => void;
  onPhone: (value: string) => void;
  onSave: () => void;
  onCancel: () => void;
}
export function ProfileEditIcon({
  name,
}: {
  name: 'pencil' | 'check' | 'close' | 'layers';
}) {
  const icons = {
    pencil: 'pencil',
    check: 'success',
    close: 'close',
    layers: 'layers',
  } as const;
  return <UiIcon name={icons[name]} />;
}
export function PersonalProfileFormWeb(p: PersonalProfileFormProps) {
  return (
    <form
      className="bx-account-personal-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (!p.busy) p.onSave();
      }}
      aria-busy={p.busy}
    >
      <label htmlFor="own-profile-name">
        Nombre
        <input
          id="own-profile-name"
          autoComplete="name"
          value={p.displayName}
          disabled={p.busy}
          onChange={(e) => p.onName(e.target.value)}
          required
        />
      </label>
      <label htmlFor="own-profile-phone">
        Teléfono (opcional)
        <input
          id="own-profile-phone"
          type="tel"
          autoComplete="tel"
          value={p.phone}
          disabled={p.busy}
          onChange={(e) => p.onPhone(e.target.value)}
          aria-describedby="own-profile-phone-hint"
        />
      </label>
      <p id="own-profile-phone-hint" className="bx-account-form-hint">
        Deja el campo vacío para retirar el teléfono.
      </p>
      {p.busy && (
        <p className="bx-account-form-message" role="status">
          Guardando perfil…
        </p>
      )}
      {p.error && (
        <p className="bx-account-form-message is-error" role="alert">
          {p.error}
        </p>
      )}
      <div className="bx-account-form-actions">
        <button type="submit" disabled={p.busy}>
          <ProfileEditIcon name="check" />
          Guardar perfil
        </button>
        <button
          type="button"
          disabled={p.busy}
          onClick={() => {
            if (!p.busy) p.onCancel();
          }}
        >
          <ProfileEditIcon name="close" />
          Cancelar edición
        </button>
      </div>
    </form>
  );
}
