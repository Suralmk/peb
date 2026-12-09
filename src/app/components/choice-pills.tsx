import type { Choice } from "../choice";

export type { Choice };

// A small set of options, one selected. Works as a radio group from the keyboard.
export function ChoicePills<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: readonly Choice<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div className="choices" role="radiogroup" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          className={option.value === value ? "pill pill--selected" : "pill"}
          onClick={() => {
            onChange(option.value);
          }}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
