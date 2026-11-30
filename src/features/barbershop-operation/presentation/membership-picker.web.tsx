import { useId } from 'react';
import { WebSelect } from '../../../shared/ui/web-select';
export function MembershipPicker({
  value,
  options,
  disabled,
  onChange,
}: {
  value: string;
  options: readonly { value: string; label: string }[];
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  const id = useId();
  return (
    <div className="bx-membership-picker">
      <span id={id} className="bx-membership-label">
        Membresía activa
      </span>
      <WebSelect
        aria-labelledby={id}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">Selecciona una membresía</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </WebSelect>
    </div>
  );
}
