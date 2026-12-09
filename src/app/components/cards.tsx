import type { ReactNode } from "react";

export function GlassCard({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={`glass-card ${className}`}>{children}</div>;
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return <h3 className="section-label">{children}</h3>;
}

// One row of a settings group: title and description on the left, the control on the right.
export function SettingsRow({
  title,
  description,
  children,
  wide = false,
}: {
  title: string;
  description: string;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <div className="settings-row">
      <div className="settings-row__text">
        <div className="row-title">{title}</div>
        <div className="row-description">{description}</div>
      </div>
      <div
        className={
          wide ? "settings-row__control settings-row__control--wide" : "settings-row__control"
        }
      >
        {children}
      </div>
    </div>
  );
}

// One item of a toggle list: its own small glass card.
export function ToggleCard({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="toggle-card">
      <div className="toggle-card__text">
        <div className="row-title">{title}</div>
        <div className="row-description">{description}</div>
      </div>
      {children}
    </div>
  );
}

export function Chip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span className="chip">
      {label}
      <button
        type="button"
        className="chip__remove"
        aria-label={`Remove ${label}`}
        onClick={onRemove}
      >
        <CloseIcon />
      </button>
    </span>
  );
}

export function CloseIcon() {
  return (
    <svg className="icon" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M4.5 4.5l7 7M11.5 4.5l-7 7" />
    </svg>
  );
}

export function CheckIcon() {
  return (
    <svg className="icon" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M3.5 8.5l3 3 6-7" />
    </svg>
  );
}
