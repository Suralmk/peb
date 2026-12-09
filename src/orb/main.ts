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

// The core is the only part that takes the mouse; everything else lets clicks through.
core.addEventListener("pointerenter", () => {
  peb.orb.setInteractive(true);
});
core.addEventListener("pointerleave", () => {
  peb.orb.setInteractive(false);
});
core.addEventListener("click", () => {
  peb.orb.click();
});
