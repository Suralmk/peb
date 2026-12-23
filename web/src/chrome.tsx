import type { ReactNode, RefObject } from "react";
import { LINKS } from "./links";
import { ThemeButton } from "./theme-button";

export function GitHubIcon() {
  return (
    <svg className="icon" viewBox="0 0 16 16" aria-hidden="true" fill="currentColor">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}

// The horizontal lockup in White. Below 24 px the mark has no ribbon (brand essentials).
function Logo() {
  return (
    <a href="/" className="logo" aria-label="Peb, home">
      <svg className="logo__mark" viewBox="0 0 100 100" aria-hidden="true">
        <defs>
          <mask id="logo-eyes">
            <rect width="100" height="100" fill="#fff" />
            <rect x="33" y="35" width="11" height="30" rx="5.5" fill="#000" />
            <rect x="56" y="35" width="11" height="30" rx="5.5" fill="#000" />
          </mask>
        </defs>
        <circle cx="50" cy="50" r="46" fill="currentColor" mask="url(#logo-eyes)" />
      </svg>
      <span className="logo__word" aria-hidden="true">
        Peb
      </span>
    </a>
  );
}

export function TopBar({ page }: { page: "home" | "features" | "other" }) {
  return (
    <header className="top">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <Logo />
      <nav className="top__nav" aria-label="Main">
        <a className="tab" href="/features" aria-current={page === "features" ? "page" : undefined}>
          Features
        </a>
        <a className="button button--outline button--small" href={LINKS.repo}>
          <GitHubIcon />
          <span className="top__label">GitHub</span>
        </a>
        <ThemeButton />
      </nav>
    </header>
  );
}

export function DownloadButton() {
  return (
    <a className="button button--primary" href={LINKS.download}>
      Download for Windows
    </a>
  );
}

// The links, then the name, as big as the window allows. Peb looks out from behind it (dock.tsx).
export function Footer({ ground }: { ground: RefObject<HTMLElement | null> }) {
  return (
    <footer className="footer">
      <nav className="footer__links" aria-label="Footer">
        <a href="/features">Features</a>
        <a href={LINKS.repo}>GitHub</a>
        <a href={LINKS.download}>Releases</a>
        <a href={LINKS.contributing}>Add a skill</a>
        <a href={LINKS.issues}>Report a problem</a>
        <a href={LINKS.licence}>MIT licence</a>
      </nav>
      <p
        ref={ground as RefObject<HTMLParagraphElement>}
        className="footer__word"
        aria-hidden="true"
      >
        PEB
      </p>
    </footer>
  );
}

export function Page({ children }: { children: ReactNode }) {
  return <main id="main">{children}</main>;
}
