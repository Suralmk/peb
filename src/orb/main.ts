import "./orb.css";
import { peb } from "./peb";

const orb = document.querySelector<HTMLElement>(".orb");
const core = document.querySelector<HTMLElement>(".orb__core");
if (orb === null || core === null) throw new Error("Orb markup missing");

peb.orb.onState((state) => {
  orb.dataset["state"] = state;
});
peb.orb.onLook((look) => {
  orb.dataset["size"] = look.size;
  orb.dataset["glow"] = look.glow;
  orb.dataset["idle"] = look.idle;
});
peb.orb.onVisible((visible) => {
  orb.dataset["visible"] = String(visible);
});

// The core is the only part that takes the mouse; everything else lets clicks through. The page
// only reports the mouse arriving: Windows sends a false "leave" once the window takes clicks, so
// the main process watches the real cursor to know when it has gone.
core.addEventListener("pointerenter", () => {
  const r = core.getBoundingClientRect();
  peb.orb.hover({ x: r.x, y: r.y, width: r.width, height: r.height });
});
core.addEventListener("click", () => {
  peb.orb.click();
});
