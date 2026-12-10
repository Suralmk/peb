import type { ReactNode } from "react";
import { Logo } from "./logo";
import { Orb, type OrbSize } from "./orb";

export function TopBar({ center, right }: { center?: ReactNode; right?: ReactNode }) {
  return (
    <header className="top-bar">
      <Logo />
      <div className="top-bar__center">{center}</div>
      <div className="top-bar__right">{right}</div>
    </header>
  );
}

export function StepDots({ current, total }: { current: number; total: number }) {
  return (
    <div
      className="step-dots"
      role="img"
      aria-label={`Step ${String(current)} of ${String(total)}`}
    >
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={i + 1 === current ? "step-dot step-dot--current" : "step-dot"} />
      ))}
    </div>
  );
}

// Top right in the app. Until the "Hey Peb" wake word arrives, the shortcut starts listening.
export function ListenStatus({ shortcut }: { shortcut: string }) {
  return (
    <div className="status">
      <span className="status__dot" />
      Press {shortcut} to talk
    </div>
  );
}

export type Width = "narrow" | "normal" | "wide";

// The shared skeleton below the top bar: orb, headline, one help line, then the content.
export function Screen({
  orb,
  title,
  help,
  width = "normal",
  titleSize = "h2",
  hero = false,
  children,
}: {
  orb: OrbSize;
  title: ReactNode;
  help: ReactNode;
  width?: Width;
  titleSize?: "h1" | "h2";
  hero?: boolean;
  children?: ReactNode;
}) {
  const Title = titleSize;
  return (
    <main className={`screen screen--${width}${hero ? " screen--hero" : ""}`}>
      <Orb size={orb} />
      <Title className="screen__title">{title}</Title>
      <p className="screen__help">{help}</p>
      {children}
    </main>
  );
}
