import { UiIcon } from './ui-icon.web';
import {
  Children,
  isValidElement,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
  type SelectHTMLAttributes,
} from 'react';
import { createPortal } from 'react-dom';
type Option = { value: string; label: string; disabled: boolean };
function text(children: ReactNode): string {
  return Children.toArray(children)
    .map((child) =>
      typeof child === 'string' || typeof child === 'number'
        ? String(child)
        : isValidElement<{ children?: ReactNode }>(child)
          ? text(child.props.children)
          : '',
    )
    .join('');
}
export function selectOptions(
  children: ReactNode,
  inherited = false,
): Option[] {
  return Children.toArray(children).flatMap((child) => {
    if (
      !isValidElement<{
        value?: string | number;
        children?: ReactNode;
        disabled?: boolean;
      }>(child)
    )
      return [];
    const p = child.props;
    if (child.type === 'option')
      return [
        {
          value: String(p.value ?? text(p.children)),
          label: text(p.children),
          disabled: inherited || !!p.disabled,
        },
      ];
    return selectOptions(p.children, inherited || !!p.disabled);
  });
}
const styles = `
.bx-web-select{position:relative;display:block;min-width:0;width:100%;}.bx-web-select>button.bx-select-trigger{box-sizing:border-box;display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;min-height:44px;padding:10px 13px;border:1px solid #dbc8ad;border-radius:10px;background:#fffdf9;color:#453521;font:inherit;font-size:13px;text-align:left;cursor:pointer;}.bx-select-trigger>span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}.bx-select-trigger>svg,.bx-select-popup svg{width:17px;height:17px;flex:none;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;}.bx-web-select>button.bx-select-trigger[aria-expanded=true]{border-color:#b58a46;box-shadow:0 0 0 3px #f6e9d1;}.bx-web-select>button.bx-select-trigger:disabled{opacity:.5;cursor:not-allowed;}.bx-select-popup{position:fixed;z-index:2147483000;box-sizing:border-box;padding:5px;border:1px solid #dfc9a8;border-radius:12px;background:#fffdfa;box-shadow:0 10px 26px #4b321b24;overflow-y:auto;overscroll-behavior:contain;font-family:var(--bx-font,system-ui,sans-serif);animation:bx-select-enter .12s ease-out;}.bx-select-popup>button{box-sizing:border-box;display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;min-height:40px;padding:9px 10px;border:0;border-radius:8px;background:transparent;color:#503d26;font:inherit;font-size:13px;text-align:left;cursor:pointer;}.bx-select-popup>button>span{overflow-wrap:anywhere;}.bx-select-popup>button:hover,.bx-select-popup>button:focus-visible{background:#f8efdf;}.bx-select-popup>button[aria-selected=true]{background:#f3e5cb;color:#80551d;font-weight:600;}.bx-select-popup>button:disabled{opacity:.4;cursor:not-allowed;}.bx-select-popup>button:focus-visible,.bx-web-select>button.bx-select-trigger:focus-visible{outline:2px solid #b08038;outline-offset:-2px;}@keyframes bx-select-enter{from{opacity:0;transform:translateY(-3px)}to{opacity:1;transform:none}}@media(prefers-reduced-motion:reduce){.bx-select-popup{animation:none;}}
`;
export function WebSelect({
  children,
  value,
  defaultValue,
  disabled,
  onChange,
  id,
  className,
  style,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement>) {
  const options = selectOptions(children),
    native = useRef<HTMLSelectElement>(null),
    trigger = useRef<HTMLButtonElement>(null),
    popup = useRef<HTMLDivElement>(null),
    uid = useId(),
    [open, setOpen] = useState(false),
    [position, setPosition] = useState<{
      top?: number;
      bottom?: number;
      left: number;
      width: number;
      maxHeight: number;
      fontFamily: string;
    } | null>(null),
    search = useRef({ text: '', time: 0 });
  const [internal, setInternal] = useState(
    String(defaultValue ?? options[0]?.value ?? ''),
  );
  const selected = String(value ?? internal);
  const visible = open && !disabled;
  const explicitLabel = props['aria-label'],
    labelledBy = props['aria-labelledby'];
  const [fieldLabel, setFieldLabel] = useState('');
  useEffect(() => {
    const control = trigger.current;
    if (!control || explicitLabel || labelledBy) return;
    const label =
      control.closest('label') ??
      (id
        ? document.querySelector<HTMLLabelElement>(
            'label[for="' + CSS.escape(id) + '"]',
          )
        : null);
    if (label) {
      const copy = label.cloneNode(true) as HTMLElement;
      copy.querySelectorAll('.bx-web-select').forEach((node) => node.remove());
      setFieldLabel(copy.textContent?.trim() ?? '');
    }
  }, [id, explicitLabel, labelledBy]);
  const positioned = position !== null;
  function close(restore = false) {
    setOpen(false);
    if (restore) trigger.current?.focus();
  }
  useEffect(() => {
    if (!visible) return;
    const place = () => {
      const b = trigger.current?.getBoundingClientRect();
      if (!b) return;
      const height = window.innerHeight,
        width = Math.min(Math.max(b.width, 180), window.innerWidth - 16),
        below = height - b.bottom - 14,
        above = b.top - 14,
        up = below < 180 && above > below,
        maxHeight = Math.max(40, Math.min(260, up ? above : below));
      setPosition({
        fontFamily: window.getComputedStyle(trigger.current!).fontFamily,
        width,
        maxHeight,
        left: Math.max(8, Math.min(b.left, window.innerWidth - width - 8)),
        top: up ? undefined : b.bottom + 6,
        bottom: up ? height - b.top + 6 : undefined,
      });
    };
    place();
    const outside = (e: PointerEvent) => {
      if (
        e.target instanceof Node &&
        !trigger.current?.contains(e.target) &&
        !popup.current?.contains(e.target)
      )
        close();
    };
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
      const current =
        popup.current?.querySelector<HTMLButtonElement>(
          '[aria-selected=true]:not(:disabled)',
        ) ??
        popup.current?.querySelector<HTMLButtonElement>(
          'button:not(:disabled)',
        );
      current?.focus({ preventScroll: true });
      current?.scrollIntoView({ block: 'nearest' });
    }
  }, [visible, positioned]);
  function keys(e: React.KeyboardEvent) {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close(true);
      return;
    }
    if (e.key === 'Tab') {
      if (visible) {
        e.preventDefault();
        const fields = Array.from(
          document.querySelectorAll<HTMLElement>(
            'a[href],button:not(:disabled),input:not(:disabled):not([type=hidden]),textarea:not(:disabled),[tabindex="0"]',
          ),
        ).filter(
          (node) =>
            node.getClientRects().length > 0 && !popup.current?.contains(node),
        );
        const index = fields.indexOf(trigger.current!);
        close();
        (fields[index + (e.shiftKey ? -1 : 1)] ?? trigger.current)?.focus();
        return;
      }
      close();
      return;
    }
    const items = Array.from(
      popup.current?.querySelectorAll<HTMLButtonElement>(
        'button:not(:disabled)',
      ) ?? [],
    );
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
      e.preventDefault();
      if (!visible) {
        setPosition(null);
        setOpen(true);
        return;
      }
      const at = items.indexOf(document.activeElement as HTMLButtonElement);
      items[
        e.key === 'Home'
          ? 0
          : e.key === 'End'
            ? items.length - 1
            : (at + (e.key === 'ArrowDown' ? 1 : -1) + items.length) %
              items.length
      ]?.focus();
    } else if (visible && e.key.length === 1 && e.key !== ' ') {
      e.preventDefault();
      const now = Date.now();
      search.current = {
        text:
          now - search.current.time > 700 ? e.key : search.current.text + e.key,
        time: now,
      };
      items
        .find((item) =>
          item.textContent
            ?.trim()
            .toLocaleLowerCase()
            .startsWith(search.current.text.toLocaleLowerCase()),
        )
        ?.focus();
    }
  }
  return (
    <span className="bx-web-select">
      <style href="bx-select-theme" precedence="default">
        {styles}
      </style>
      <select
        {...props}
        ref={native}
        id={id ? id + '-native' : undefined}
        value={value}
        defaultValue={defaultValue}
        disabled={disabled}
        onChange={(e) => {
          setInternal(e.target.value);
          onChange?.(e);
        }}
        hidden
        aria-hidden="true"
        tabIndex={-1}
        onInvalid={(e) => {
          e.preventDefault();
          trigger.current?.focus();
        }}
      >
        {children}
      </select>
      <button
        id={id}
        ref={trigger}
        type="button"
        className={'bx-select-trigger' + (className ? ' ' + className : '')}
        style={style}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={visible}
        aria-controls={uid}
        aria-label={
          props['aria-label'] ??
          (fieldLabel
            ? fieldLabel +
              ': ' +
              (options.find((o) => o.value === selected)?.label ?? '')
            : undefined)
        }
        aria-labelledby={
          props['aria-labelledby']
            ? props['aria-labelledby'] + ' ' + uid + '-value'
            : undefined
        }
        aria-describedby={props['aria-describedby']}
        aria-invalid={props['aria-invalid']}
        title={props.title}
        onClick={() => {
          if (!visible) setPosition(null);
          setOpen((v) => !v);
        }}
        onKeyDown={keys}
      >
        <span id={uid + '-value'}>
          {options.find((o) => o.value === selected)?.label ?? 'Seleccionar'}
        </span>
        <UiIcon name="down" />
      </button>
      {visible &&
        position &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popup}
            id={uid}
            role="listbox"
            aria-label={
              props['aria-label'] ?? (fieldLabel || 'Opciones disponibles')
            }
            className="bx-select-popup"
            style={position}
            onKeyDown={keys}
          >
            {options.map((option, index) => (
              <button
                key={option.value + ':' + index}
                type="button"
                role="option"
                tabIndex={-1}
                disabled={option.disabled}
                aria-selected={selected === option.value}
                onClick={() => {
                  const element = native.current;
                  if (element) {
                    element.value = option.value;
                    element.dispatchEvent(
                      new Event('change', { bubbles: true }),
                    );
                  }
                  close(true);
                }}
              >
                <span>{option.label}</span>
                {selected === option.value && <UiIcon name="check" />}
              </button>
            ))}
          </div>,
          document.body,
        )}
    </span>
  );
}
