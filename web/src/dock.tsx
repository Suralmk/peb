import { useEffect, useRef, type RefObject } from "react";
import type { PebView } from "./use-peb";

const CANVAS = 115;
const RESTING = 1.1;
const LARGEST = 2.2;
// How far Peb sinks behind the letters, in canvas px: they cover the core up to below its eyes.
const SINK = 42;

const mix = (from: number, to: number, by: number) => from + (to - from) * by;

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

// The one Peb on the page. It lives where it lives on the desktop: bottom center, with its words
// above it. It starts large under the headline, settles to its everyday size as the page
// scrolls, and at the end looks out from behind the big PEB.
export function Dock({
  view,
  hero,
  ground,
}: {
  view: PebView;
  // What Peb must stay below at the top of the page; without it Peb keeps its everyday size.
  hero?: RefObject<HTMLElement | null>;
  ground: RefObject<HTMLElement | null>;
}) {
  const dock = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let frame = 0;
    const place = () => {
      frame = 0;
      const el = dock.current;
      if (el === null) return;
      const height = window.innerHeight;
      let scale = RESTING;
      if (hero?.current) {
        // Room between the buttons and the window's edge, less the pill and its gaps.
        const top = hero.current.getBoundingClientRect().bottom + window.scrollY;
        const large = clamp((height - top - 96) / (CANVAS * 1.2), 0.9, LARGEST);
        const left = clamp(1 - window.scrollY / (height * 0.7), 0, 1);
        scale = RESTING + (large - RESTING) * left;
      }
      // The Night horizon Peb stands on in light mode: just above the orb.
      let horizon = scale * CANVAS * 1.16;
      let lift = 0;
      const word = ground.current;
      if (word !== null) {
        const above = Math.max(0, height - word.getBoundingClientRect().top);
        const arrived = clamp(above / 220, 0, 1);
        scale = mix(scale, clamp((word.offsetWidth * 0.25) / 56, 1, 2.8), arrived);
        lift = above - SINK * scale * arrived;
        const footer = word.parentElement?.getBoundingClientRect().top ?? height;
        horizon = Math.max(horizon, height - footer);
      }
      const root = document.documentElement.style;
      root.setProperty("--dock-scale", scale.toFixed(4));
      root.setProperty("--dock-lift", `${lift.toFixed(1)}px`);
      root.setProperty("--horizon", `${horizon.toFixed(1)}px`);
      root.setProperty("--dock-fade", clamp(1 - lift / 160, 0, 1).toFixed(3));
    };
    const queue = () => {
      if (frame === 0) frame = requestAnimationFrame(place);
    };
    place();
    void document.fonts.ready.then(queue);
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
    };
  }, [hero, ground]);

  return (
    <>
      <div className="under" aria-hidden="true">
        <div className="under__fade" />
        <div className="glow__pool glow__pool--blue" />
        <div className="glow__pool glow__pool--sky" />
        <div className="glow__pool glow__pool--cyan" />
      </div>
      <div ref={dock} className="dock">
        <p className="pill" data-shown={view.shown} aria-hidden="true">
          {view.pill}
        </p>
        <div className="dock__orb" aria-hidden="true">
          <div className="orb" data-state={view.phase}>
            <div className="orb__body">
              <div className="orb__breathe">
                <div className="orb__glow" />
                <div className="orb__ribbons">
                  {(["a", "b", "c"] as const).map((r) => (
                    <div key={r} className={`orb__spin orb__spin--${r}`}>
                      <div className="orb__boost">
                        <div className={`orb__ribbon orb__ribbon--${r}`} />
                      </div>
                    </div>
                  ))}
                </div>
                <div className="orb__core">
                  <div className="orb__eyes">
                    <span className="orb__eye" />
                    <span className="orb__eye" />
                  </div>
                  <svg className="orb__check" viewBox="0 0 24 24">
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  </svg>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <p className="visually-hidden" role="status">
        {view.pressed && view.phase === "done" ? view.pill : ""}
      </p>
    </>
  );
}
