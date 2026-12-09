import "./orb.css";

const orb = document.querySelector<HTMLElement>(".orb");
const core = document.querySelector<HTMLElement>(".orb__core");
if (orb === null || core === null) throw new Error("Orb markup missing");

window.peb.orb.onState((state) => {
  orb.dataset["state"] = state;
});
window.peb.orb.onLook((look) => {
  orb.dataset["size"] = look.size;
  orb.dataset["glow"] = look.glow;
  orb.dataset["idle"] = look.idle;
});
window.peb.orb.onVisible((visible) => {
  orb.dataset["visible"] = String(visible);
});

// The core is the only part that takes the mouse; everything else lets clicks through.
core.addEventListener("pointerenter", () => {
  window.peb.orb.setInteractive(true);
});
core.addEventListener("pointerleave", () => {
  window.peb.orb.setInteractive(false);
});
core.addEventListener("click", () => {
  window.peb.orb.click();
});
