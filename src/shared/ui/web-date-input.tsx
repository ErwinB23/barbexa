import { UiIcon } from './ui-icon.web';
import {
  useEffect,
  useId,
  useRef,
  useState,
  type InputHTMLAttributes,
} from 'react';
import { createPortal } from 'react-dom';

const css = `
.bx-date-field{display:block;position:relative;width:100%;max-width:300px;min-width:0;}
.bx-date-field>button.bx-date-trigger{box-sizing:border-box;display:flex;align-items:center;justify-content:space-between;gap:16px;width:100%;min-height:44px;padding:11px 14px;border:1px solid #dbc8ad;border-radius:11px;background:#fffdf9;color:#453521;font:inherit;font-size:14px;cursor:pointer;text-align:left;}
.bx-date-field>button.bx-date-trigger:disabled{opacity:.5;cursor:not-allowed;}.bx-date-trigger svg{width:19px;height:19px;fill:none;stroke:#926124;stroke-width:1.8;flex:none;}.bx-date-trigger:focus-visible,.bx-date-popup button:focus-visible{outline:2px solid #ad7d32;outline-offset:2px;}
.bx-date-popup{position:fixed;z-index:2147483000;box-sizing:border-box;width:300px;max-width:calc(100vw - 20px);padding:16px;border:1px solid #dfc9a8;border-radius:16px;background:#fffdfa;color:#453521;box-shadow:0 12px 36px #4b321b29;font:14px system-ui,sans-serif;max-height:calc(100vh - 20px);overflow:auto;}
.bx-date-popup .bx-date-heading{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:12px;}.bx-date-heading strong{text-transform:capitalize;font-size:14px;}.bx-date-popup button{border:0;border-radius:9px;background:transparent;color:inherit;font:inherit;cursor:pointer;}.bx-date-heading button{width:34px;height:34px;font-size:24px;}.bx-date-popup button:hover{background:#f6ecd9;}.bx-date-popup button:disabled{opacity:.3;cursor:not-allowed;}.bx-date-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:3px;}.bx-date-grid>span{text-align:center;font-size:11px;color:#867052;padding:5px 0;}.bx-date-grid>button{height:34px;font-size:13px;}.bx-date-grid>button[aria-pressed=true]{background:#85551f;color:white;font-weight:700;}.bx-date-grid>button[aria-current=date]{box-shadow:inset 0 0 0 1px #b88b45;}.bx-date-footer{display:flex;justify-content:space-between;gap:8px;border-top:1px solid #eddfcc;margin-top:12px;padding-top:9px;}.bx-date-footer button{padding:7px 9px;font-size:12px;}
`;
const today = () =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Lima',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
const dateOf = (value: string) => new Date(`${value}T12:00:00Z`);
export function WebDateInput({
  value,
  onChange,
  disabled,
  id,
  min,
  max,
  required,
  className,
  style,
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  const native = useRef<HTMLInputElement>(null),
    trigger = useRef<HTMLButtonElement>(null),
    popup = useRef<HTMLDivElement>(null);
  const focusDay = useRef<string | null>(null);
  const uid = useId(),
    current = String(value ?? ''),
    lower = String(min ?? '0001-01-01'),
    upper = String(max ?? '9999-12-31');
  const [open, setOpen] = useState(false),
    [month, setMonth] = useState((current || today()).slice(0, 7));
  const [position, setPosition] = useState<{
    top?: number;
    bottom?: number;
    left: number;
    fontFamily: string;
    maxHeight: number;
  } | null>(null);
  const positioned = position !== null;
  const visible = open && !disabled;
  function close() {
    setOpen(false);
    trigger.current?.focus();
  }
  function pick(date: string) {
    const input = native.current;
    if (!input || (date && (date < lower || date > upper))) return;
    // Native setter bypasses React's value tracker so the original onChange runs.
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    )?.set?.call(input, date);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    close();
  }
  useEffect(() => {
    if (!visible) return;
    const place = () => {
      const rect = trigger.current?.getBoundingClientRect();
      if (!rect) return;
      const below = Math.max(0, window.innerHeight - rect.bottom - 16);
      const above = Math.max(0, rect.top - 16);
      const up = below < 420 && above > below;
      setPosition({
        fontFamily: getComputedStyle(trigger.current!).fontFamily,
        left: Math.max(10, Math.min(rect.left, window.innerWidth - 310)),
        maxHeight: up ? above : below,
        ...(up
          ? { bottom: window.innerHeight - rect.top + 6 }
          : { top: rect.bottom + 6 }),
      });
    };
    const outside = (event: PointerEvent) => {
      if (
        !popup.current?.contains(event.target as Node) &&
        !trigger.current?.contains(event.target as Node)
      )
        setOpen(false);
    };
    place();
    document.addEventListener('pointerdown', outside);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      document.removeEventListener('pointerdown', outside);
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [visible]);
  useEffect(() => {
    if (visible && positioned) {
      (
        (focusDay.current
          ? popup.current?.querySelector<HTMLButtonElement>(
              `button[data-date="${focusDay.current}"]:not(:disabled)`,
            )
          : null) ??
        popup.current?.querySelector<HTMLButtonElement>(
          'button[aria-pressed=true]:not(:disabled)',
        ) ??
        popup.current?.querySelector<HTMLButtonElement>(
          '.bx-date-grid>button:not(:disabled)',
        )
      )?.focus({ preventScroll: true });
      focusDay.current = null;
    }
  }, [visible, month, positioned]);
  const first = dateOf(`${month}-01`),
    offset = (first.getUTCDay() + 6) % 7;
  const end = new Date(first);
  end.setUTCMonth(end.getUTCMonth() + 1, 0);
  const move = (by: number) => {
    const next = new Date(first);
    next.setUTCMonth(next.getUTCMonth() + by);
    setMonth(next.toISOString().slice(0, 7));
  };
  return (
    <span className={`bx-date-field ${className ?? ''}`} style={style}>
      <style href="bx-date-theme" precedence="default">
        {css}
      </style>
      <input
        {...props}
        id={id ? `${id}-native` : undefined}
        ref={native}
        type="date"
        value={value}
        min={min}
        max={max}
        disabled={disabled}
        required={required}
        onChange={onChange}
        aria-hidden="true"
        tabIndex={-1}
        style={{
          position: 'absolute',
          width: 1,
          height: 1,
          opacity: 0,
          pointerEvents: 'none',
        }}
        onInvalid={() => trigger.current?.focus()}
      />
      <button
        ref={trigger}
        id={id}
        type="button"
        className="bx-date-trigger"
        disabled={disabled}
        aria-label={props['aria-label']}
        aria-describedby={props['aria-describedby']}
        aria-haspopup="dialog"
        aria-expanded={visible}
        aria-controls={visible ? uid : undefined}
        onClick={() => {
          setMonth((current || today()).slice(0, 7));
          setOpen(!open);
        }}
      >
        <span>
          {current
            ? new Intl.DateTimeFormat('es-PE', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
                timeZone: 'UTC',
              }).format(dateOf(current))
            : 'Elegir fecha'}
        </span>
        <UiIcon name="calendar" />
      </button>
      {visible &&
        position &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popup}
            id={uid}
            role="dialog"
            aria-label={props['aria-label'] ?? 'Elegir fecha'}
            className="bx-date-popup"
            style={position}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                event.preventDefault();
                event.stopPropagation?.();
                close();
              }
              if (event.key === 'Tab') {
                const buttons = Array.from(
                  popup.current?.querySelectorAll<HTMLButtonElement>(
                    'button:not(:disabled)',
                  ) ?? [],
                );
                if (event.shiftKey && event.target === buttons[0]) {
                  event.preventDefault();
                  buttons.at(-1)?.focus();
                } else if (!event.shiftKey && event.target === buttons.at(-1)) {
                  event.preventDefault();
                  buttons[0]?.focus();
                }
              }
              const target = event.target as HTMLButtonElement;
              if (!target.dataset.date) return;
              const step = (
                {
                  ArrowLeft: -1,
                  ArrowRight: 1,
                  ArrowUp: -7,
                  ArrowDown: 7,
                } as Record<string, number>
              )[event.key];
              if (step) {
                event.preventDefault();
                const next = dateOf(target.dataset.date);
                next.setUTCDate(next.getUTCDate() + step);
                const day = next.toISOString().slice(0, 10);
                if (day >= lower && day <= upper) {
                  if (day.slice(0, 7) !== month) {
                    focusDay.current = day;
                    setMonth(day.slice(0, 7));
                  } else
                    popup.current
                      ?.querySelector<HTMLButtonElement>(
                        `button[data-date="${day}"]`,
                      )
                      ?.focus();
                }
              }
            }}
          >
            <div className="bx-date-heading">
              <button
                type="button"
                aria-label="Mes anterior"
                disabled={month <= lower.slice(0, 7)}
                onClick={() => move(-1)}
              >
                <UiIcon name="previous" />
              </button>
              <strong aria-live="polite">
                {new Intl.DateTimeFormat('es-PE', {
                  month: 'long',
                  year: 'numeric',
                  timeZone: 'UTC',
                }).format(first)}
              </strong>
              <button
                type="button"
                aria-label="Mes siguiente"
                disabled={month >= upper.slice(0, 7)}
                onClick={() => move(1)}
              >
                <UiIcon name="next" />
              </button>
            </div>
            <div className="bx-date-grid">
              {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((day, i) => (
                <span key={i}>{day}</span>
              ))}
              {Array.from({ length: offset }, (_, i) => (
                <span key={`empty-${i}`} />
              ))}
              {Array.from({ length: end.getUTCDate() }, (_, i) => {
                const day = `${month}-${String(i + 1).padStart(2, '0')}`;
                return (
                  <button
                    key={day}
                    type="button"
                    data-date={day}
                    aria-label={day}
                    aria-pressed={day === current}
                    aria-current={day === today() ? 'date' : undefined}
                    disabled={day < lower || day > upper}
                    onClick={() => pick(day)}
                  >
                    {i + 1}
                  </button>
                );
              })}
            </div>
            <div className="bx-date-footer">
              {!required && (
                <button type="button" onClick={() => pick('')}>
                  Borrar
                </button>
              )}
              <button
                type="button"
                disabled={today() < lower || today() > upper}
                onClick={() => pick(today())}
              >
                Hoy
              </button>
              <button type="button" onClick={close}>
                Cerrar
              </button>
            </div>
          </div>,
          document.body,
        )}
    </span>
  );
}
