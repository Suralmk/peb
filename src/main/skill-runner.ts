import type { ActivityEntry } from "../shared/activity";
import type { OrbState } from "../shared/orb";
import type { SkillResult } from "../skills/skill";

// Runs one request through the engine with orb feedback (working, then done or back to idle) and
// writes the result line to the activity log.
export function createSkillRunner(o: {
  run: (request: unknown) => Promise<SkillResult>;
  setOrb: (state: OrbState) => void;
  log: (entry: ActivityEntry) => void;
  now?: () => Date;
}): { run: (request: unknown) => Promise<SkillResult> } {
  const now = o.now ?? (() => new Date());
  return {
    run: async (request) => {
      o.setOrb("working");
      const result = await o.run(request);
      o.setOrb(result.ok ? "done" : "idle");
      // Recent shows what Peb did; failures are answered on screen but not kept.
      if (result.ok) o.log({ at: now().toISOString(), message: result.message, ok: true });
      return result;
    },
  };
}
