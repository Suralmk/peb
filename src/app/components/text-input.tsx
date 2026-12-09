import { useId, type InputHTMLAttributes } from "react";

// Pill-shaped glass input. The label sits above (or is given by the row it lives in); the
// placeholder is only ever an example.
export function TextInput({
  label,
  hiddenLabel = false,
  inCard = false,
  className = "",
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  hiddenLabel?: boolean;
  inCard?: boolean;
}) {
  const id = useId();
  return (
    <div className={`field ${className}`}>
      <label htmlFor={id} className={hiddenLabel ? "visually-hidden" : "field__label"}>
        {label}
      </label>
      <input
        id={id}
        className={inCard ? "input input--card" : "input"}
        spellCheck={false}
        {...rest}
      />
    </div>
  );
}
