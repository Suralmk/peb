// The shortcut is saved as the user reads it ("Ctrl + Alt + Space"). Electron wants an
// accelerator ("Ctrl+Alt+Space"). Only known modifiers and keys pass; anything else is refused.

const MODIFIERS: Record<string, string> = {
  ctrl: "Ctrl",
  control: "Ctrl",
  alt: "Alt",
  shift: "Shift",
  win: "Super",
  windows: "Super",
  super: "Super",
};

const NAMED_KEYS = [
  "Space",
  "Enter",
  "Tab",
  "Backspace",
  "Delete",
  "Insert",
  "Home",
  "End",
  "PageUp",
  "PageDown",
  "Up",
  "Down",
  "Left",
  "Right",
  "Escape",
];

function keyName(token: string): string | undefined {
  if (/^[a-z0-9]$/i.test(token)) return token.toUpperCase();
  const f = /^f([1-9]|1[0-9]|2[0-4])$/i.exec(token);
  if (f !== null) return `F${f[1] ?? ""}`;
  return NAMED_KEYS.find((k) => k.toLowerCase() === token.toLowerCase());
}

export function toAccelerator(text: string): string | undefined {
  const tokens = text
    .split("+")
    .map((t) => t.trim())
    .filter((t) => t !== "");
  if (tokens.length < 2) return undefined;
  const last = tokens[tokens.length - 1] ?? "";
  const key = keyName(last);
  if (key === undefined) return undefined;
  const mods: string[] = [];
  for (const token of tokens.slice(0, -1)) {
    const mod = MODIFIERS[token.toLowerCase()];
    if (mod === undefined || mods.includes(mod)) return undefined;
    mods.push(mod);
  }
  return [...mods, key].join("+");
}
