// Horizontal lockup in Peb White (ADR 0006). The mark renders at 20 px, so it drops the ribbon
// and enlarges the face (CLAUDE.md §6).
export function Logo() {
  return (
    <span className="logo" aria-label="Peb">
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
    </span>
  );
}
