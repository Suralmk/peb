import { useEffect, useId, useRef, useState } from "react";
import type { Choice } from "./choice-pills";

// Glass dropdown. The open list is solid Navy (CLAUDE.md §6). Keyboard: Enter/Space/Arrow
// open it; arrows move; Enter picks; Escape closes.
export function Select<T extends string>({
  options,
  value,
  onChange,
  label,
  disabled = false,
}: {
  options: readonly Choice<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const listId = useId();
  const current = options.find((o) => o.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => {
      document.removeEventListener("mousedown", close);
    };
  }, [open]);

  const openList = () => {
    setActive(
      Math.max(
        0,
        options.findIndex((o) => o.value === value),
      ),
    );
    setOpen(true);
  };
  const pick = (index: number) => {
    const option = options[index];
    if (option !== undefined) onChange(option.value);
    setOpen(false);
  };

  return (
    <div className="select" ref={root}>
      <button
        type="button"
        className="select__trigger"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        disabled={disabled}
        onClick={() => {
          if (open) setOpen(false);
          else openList();
        }}
        onKeyDown={(event) => {
          if (!open && ["ArrowDown", "ArrowUp"].includes(event.key)) {
            event.preventDefault();
            openList();
          } else if (open && event.key === "ArrowDown") {
            event.preventDefault();
            setActive((i) => Math.min(options.length - 1, i + 1));
          } else if (open && event.key === "ArrowUp") {
            event.preventDefault();
            setActive((i) => Math.max(0, i - 1));
          } else if (open && (event.key === "Enter" || event.key === " ")) {
            event.preventDefault();
            pick(active);
          } else if (event.key === "Escape") {
            setOpen(false);
          }
        }}
      >
        <span>{current?.label}</span>
        <svg className="select__arrow" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M4 6l4 4 4-4" />
        </svg>
      </button>
      {open && (
        <ul className="select__list" role="listbox" id={listId} aria-label={label}>
          {options.map((option, index) => (
            <li
              key={option.value}
              role="option"
              aria-selected={option.value === value}
              className={
                index === active ? "select__option select__option--active" : "select__option"
              }
              onMouseEnter={() => {
                setActive(index);
              }}
              onMouseDown={(event) => {
                event.preventDefault();
                pick(index);
              }}
            >
              {option.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
