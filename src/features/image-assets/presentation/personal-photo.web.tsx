import {
  useEffect,
  useMemo,
  useState,
  useCallback,
  useRef,
  type ReactNode,
} from 'react';
import { createShopPhoto } from '../application/shop-photo';
import { WorkspaceIcon } from '../../../shared/ui/workspace-icon.web';
import type { ImageGateway } from '../application/image-gateway';
import {
  createPersonalPhoto,
  type PersonalPhotoConfiguration,
  type PersonalPhotoChange,
} from '../application/personal-photo';
import type { SelectedImage } from '../application/image-upload';
import { PersonalPhotoContext } from '../../../shared/ui/personal-photo-context';
export function PersonalPhotoWeb({
  gateway,
  children,
  select,
  shopId,
  shopPurpose = 'cover',
  onSaved,
}: {
  gateway: ImageGateway;
  shopId?: string;
  shopPurpose?: 'cover' | 'profile';
  onSaved?: () => void;
  children?: ReactNode;
  select: (file: File) => Promise<SelectedImage>;
}) {
  const app = useMemo(
    () =>
      shopId
        ? createShopPhoto(
            gateway,
            shopId,
            () => crypto.randomUUID(),
            shopPurpose,
          )
        : createPersonalPhoto(gateway, () => crypto.randomUUID()),
    [gateway, shopId, shopPurpose],
  );
  const isShopProfile = !!shopId && shopPurpose === 'profile';
  const title = shopId
    ? isShopProfile
      ? 'Perfil de barbería'
      : 'Fotografía de portada'
    : 'Fotografía personal';
  const [previewFailed, setPreviewFailed] = useState(false);
  const [saved, setSaved] = useState<string | null>(null),
    [preview, setPreview] = useState<string | null>(null);
  const [config, setConfig] = useState<PersonalPhotoConfiguration | null>(null),
    [change, setChange] = useState<PersonalPhotoChange | null>(null);
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState(''),
    [confirm, setConfirm] = useState(false);
  const life = useRef({ active: true, busy: false });
  useEffect(() => {
    const current = life.current;
    current.active = true;
    return () => {
      current.active = false;
    };
  }, [life]);
  useEffect(
    () => () => {
      if (saved) URL.revokeObjectURL(saved);
    },
    [saved],
  );
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  const reload = useCallback(async () => {
    const current = await app.read();
    const image = await gateway.read(
      shopId
        ? {
            action:
              shopPurpose === 'profile'
                ? 'read-shop-profile-photo'
                : 'read-shop-photo',
            barbershopId: shopId,
            context: 'administration',
          }
        : { action: 'read-personal-photo' },
    );
    if (life.current.active) {
      setConfig(current);
      setPreviewFailed(false);
      setSaved(
        image.bytes
          ? URL.createObjectURL(
              new Blob([image.bytes as Uint8Array<ArrayBuffer>], {
                type: 'image/webp',
              }),
            )
          : null,
      );
    }
  }, [app, gateway, life, shopId, shopPurpose]);
  useEffect(() => {
    void reload().catch(() => {
      if (life.current.active)
        setMessage('No se pudo consultar tu fotografía. Reintenta.');
    });
  }, [reload, life]);
  const save = async () => {
    if (!change || !config || life.current.busy) return;
    life.current.busy = true;
    setBusy(true);
    let committed = false;
    try {
      const result = await app.save(config.revision, change);
      committed = true;
      onSaved?.();
      if (life.current.active) {
        setConfig(result);
        setChange(null);
      }
      await reload();
      if (life.current.active) {
        setChange(null);
        setPreview(null);
        setMessage('Fotografía actualizada.');
      }
    } catch (error) {
      if (life.current.active) {
        const code =
          error && typeof error === 'object' && 'code' in error
            ? String(error.code)
            : '';
        if (['UNAUTHENTICATED', 'FORBIDDEN'].includes(code)) {
          setSaved(null);
          setPreview(null);
          setChange(null);
          setConfig(null);
        }
        setMessage(
          committed
            ? 'Fotografía guardada. No se pudo cargar la vista; pulsa Cancelar / consultar para actualizarla.'
            : code === 'REVISION_CONFLICT'
              ? 'La fotografía cambió en otra sesión. Consulta la versión actual.'
              : code === 'UPLOAD_EXPIRED'
                ? 'La subida no se completó. Tu fotografía anterior se conserva; vuelve a guardar.'
                : [
                      'INVALID_IMAGE',
                      'UNSUPPORTED_IMAGE',
                      'IMAGE_TOO_LARGE',
                      'IMAGE_LIMITS_EXCEEDED',
                    ].includes(code)
                  ? 'Usa PNG, JPG o WebP estático, hasta 5 MiB y 4,19 megapíxeles, con lados de 128 a 4096 píxeles. Tu fotografía anterior se conserva.'
                  : 'No se confirmó el cambio. Tu fotografía anterior se conserva. Puedes reintentar.',
        );
      }
    } finally {
      life.current.busy = false;
      if (life.current.active) setBusy(false);
    }
  };
  const editor = (
    <section
      className={
        shopId
          ? 'bx-shop-image-panel'
          : 'bx-account-personal-form bx-personal-photo-editor'
      }
      aria-label={title}
      aria-busy={busy}
      style={{ marginBottom: shopId ? 20 : 0 }}
    >
      {!shopId && (
        <style>{`
.bx-personal-photo-editor.bx-account-personal-form{display:grid;grid-template-columns:88px minmax(0,1fr);gap:10px 20px;align-items:start;padding:18px;border:1px solid #e8dbc6;border-radius:14px;background:#fcf8f1;}
.bx-personal-photo-editor>h3{grid-column:2;margin:0;font-size:17px;line-height:1.4;font-weight:650;color:#35291e;}
.bx-personal-photo-editor>p{grid-column:2;margin:0;font-size:12px;line-height:1.65;color:#7a6a55;}
.bx-personal-photo-avatar{grid-column:1;grid-row:1/4;width:88px;height:88px;overflow:hidden;display:grid;place-items:center;border-radius:50%;background:#f4e6cd;border:2px solid #fff;box-shadow:0 0 0 1px #dec5a0;}
.bx-personal-photo-avatar>img{width:100%!important;height:100%!important;object-fit:cover;}.bx-personal-photo-avatar>svg{width:40px;height:40px;color:#936324;}
.bx-personal-photo-editor>label{grid-column:2;display:grid;gap:6px;font-size:12px;color:#4e3d28;font-weight:600;min-width:0;}
.bx-personal-photo-editor input[type=file]{box-sizing:border-box;width:100%;min-width:0;min-height:44px;padding:6px 8px;font-size:12px;color:#7b6b56;border:1px solid #e0ceb2;border-radius:10px;background:#fffdf8;}
.bx-personal-photo-editor input[type=file]::file-selector-button{font:inherit;font-weight:600;color:#80551f;background:#f7e9d1;border:0;border-radius:7px;padding:8px 12px;margin-right:10px;cursor:pointer;}
.bx-personal-photo-editor input[type=file]:focus-visible{outline:2px solid #b08038;outline-offset:3px;}
.bx-personal-photo-editor>.bx-account-form-actions{grid-column:2;gap:8px!important;margin-top:2px!important;}
.bx-personal-photo-editor .bx-account-form-actions button{min-height:40px;padding:9px 12px;font:inherit;font-size:12px;font-weight:600;border:1px solid #ddcaac;border-radius:9px;color:#78501e;background:#fffdf8;cursor:pointer;}
.bx-personal-photo-editor .bx-account-form-actions>.bx-personal-photo-save{background:#80551f;border-color:#80551f;color:#fffaf0;}.bx-personal-photo-editor button:disabled{opacity:.45;cursor:not-allowed;}.bx-personal-photo-editor button:focus-visible{outline:2px solid #b08038;outline-offset:3px;}
.bx-personal-photo-editor>p[role=status]{grid-column:1/-1;padding:9px 12px;border-radius:9px;background:#f4ead8;color:#785324;}.bx-personal-photo-editor>p[role=status]:empty{display:none;}
@media(max-width:600px){.bx-personal-photo-editor.bx-account-personal-form{padding:14px;grid-template-columns:64px minmax(0,1fr);gap:10px 14px;}.bx-personal-photo-avatar{width:64px;height:64px;}.bx-personal-photo-editor>label,.bx-personal-photo-editor>.bx-account-form-actions{grid-column:1/-1;}.bx-personal-photo-editor>h3{font-size:16px;}}
`}</style>
      )}
      {shopId ? (
        <header className="bx-shop-image-heading">
          <h3>{title}</h3>
          <span
            className={
              config?.photo === 'ready' && !change ? 'is-current' : 'is-draft'
            }
          >
            {busy
              ? 'Guardando…'
              : change
                ? change.kind === 'remove'
                  ? 'Retirada pendiente'
                  : 'Sin guardar'
                : config?.photo === 'ready'
                  ? 'Imagen vigente'
                  : config
                    ? 'Sin imagen'
                    : 'Consultando…'}
          </span>
        </header>
      ) : (
        <h3>Fotografía personal</h3>
      )}
      <p>
        {shopId
          ? isShopProfile
            ? 'Logo o fotografía de la barbería. Cuadro de hasta 512 × 512, sin recortes; conserva todo el contenido.'
            : 'Se muestra en Explorar y en la cabecera. Recorte horizontal 16:9, hasta 1280 × 720.'
          : 'Solo tú puedes cambiarla. También se muestra en tus perfiles profesionales visibles.'}{' '}
        PNG, JPG o WebP: hasta 5 MiB y 4,19 megapíxeles; lados de 128 a 4096
        píxeles.
      </p>
      {shopId ? (
        <div
          className={
            'bx-shop-image-preview' + (isShopProfile ? ' is-profile' : '')
          }
        >
          {(preview || saved) && !previewFailed ? (
            <img
              src={preview || saved || ''}
              alt={'Vista previa: ' + title}
              onError={() => {
                setPreviewFailed(true);
                setMessage(
                  'No se pudo mostrar la imagen. Selecciona un archivo válido o consulta la imagen vigente.',
                );
              }}
            />
          ) : (
            <div className="bx-shop-image-placeholder">
              <WorkspaceIcon name="shop" />
              <span>
                {isShopProfile
                  ? 'Sin imagen de perfil'
                  : 'Sin portada personalizada'}
              </span>
            </div>
          )}
        </div>
      ) : (
        <div className="bx-personal-photo-avatar">
          {preview || saved ? (
            <img
              src={preview || saved || ''}
              alt={
                shopId
                  ? 'Vista previa del encuadre de la barbería'
                  : 'Vista previa de tu fotografía personal'
              }
              style={{
                width: shopId ? 'min(100%, 480px)' : 96,
                height: shopId ? 'auto' : 96,
                aspectRatio: shopId ? '16 / 9' : '1',
                objectFit: 'cover',
                borderRadius: shopId ? 14 : '50%',
              }}
            />
          ) : (
            <WorkspaceIcon name="user" />
          )}
        </div>
      )}
      <label className={shopId ? 'bx-shop-image-select' : undefined}>
        {isShopProfile
          ? 'Seleccionar imagen de perfil'
          : 'Seleccionar fotografía'}
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          disabled={busy || app.isPending()}
          onChange={async (event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = '';
            if (!file) return;
            try {
              const image = await select(file);
              if (life.current.active) {
                setPreviewFailed(false);
                setChange({ kind: 'replace', image });
                setPreview(URL.createObjectURL(file));
                setMessage('Vista previa sin guardar.');
              }
            } catch {
              if (life.current.active)
                setMessage(
                  'Selecciona una imagen estática válida de hasta 5 MiB.',
                );
            }
          }}
        />
      </label>
      <div
        className="bx-account-form-actions"
        style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 12 }}
      >
        <button
          type="button"
          className={!shopId ? 'bx-personal-photo-save' : undefined}
          disabled={busy || !change || !config}
          onClick={() => void save()}
        >
          {shopId
            ? busy
              ? 'Guardando…'
              : app.isPending()
                ? 'Reintentar'
                : isShopProfile
                  ? 'Guardar perfil'
                  : 'Guardar portada'
            : app.isPending()
              ? 'Reintentar fotografía'
              : 'Guardar fotografía'}
        </button>
        <button
          type="button"
          disabled={busy || app.isPending() || !saved}
          onClick={() => setConfirm(true)}
        >
          {shopId ? 'Retirar' : 'Retirar fotografía'}
        </button>
        <button
          type="button"
          disabled={busy || app.isPending()}
          onClick={() => {
            setChange(null);
            setPreview(null);
            setMessage('');
            void reload().catch(() =>
              setMessage('No se pudo consultar la fotografía.'),
            );
          }}
        >
          Cancelar / consultar
        </button>
      </div>
      {confirm && (
        <div
          className="bx-account-form-actions"
          role="group"
          aria-label="Confirmar retirada de fotografía"
        >
          <p>
            {shopId
              ? isShopProfile
                ? '¿Retirar el perfil y volver al icono de tijeras?'
                : '¿Retirar la portada y mostrar la imagen alternativa?'
              : '¿Retirar tu fotografía y volver a las iniciales?'}
          </p>
          <button
            type="button"
            onClick={() => {
              setChange({ kind: 'remove', confirmed: true });
              setPreview(null);
              setConfirm(false);
              setMessage(
                'Retirada pendiente. Guarda el cambio para confirmarla.',
              );
            }}
          >
            Retirar al guardar
          </button>
          <button type="button" onClick={() => setConfirm(false)}>
            Conservar fotografía
          </button>
        </div>
      )}
      <p role="status">
        {busy ? 'Guardando o consultando fotografía…' : message}
      </p>
    </section>
  );
  if (shopId) return editor;
  return (
    <PersonalPhotoContext.Provider value={{ url: saved, editor }}>
      {children}
    </PersonalPhotoContext.Provider>
  );
}
