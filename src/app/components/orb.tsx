import "../../orb/orb-art.css";

export type OrbSize = "large" | "medium" | "small";

// The same artwork as the desktop orb, awake (eyes open), at the window's three sizes.
export function Orb({ size }: { size: OrbSize }) {
  return (
    <div className={`window-orb window-orb--${size}`} aria-hidden="true">
      <div className="orb" data-state="awake">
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
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
