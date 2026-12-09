import type { SkillGroupId } from "../shared/skills-catalog";
import { isRecord } from "../shared/validate";
import type { Capabilities } from "./capabilities";
import { failed, type AnySkill, type SkillResult } from "./skill";

export type EngineDeps = {
  registry: readonly AnySkill[];
  isEnabled: (group: SkillGroupId) => boolean;
  ctx: Capabilities;
};

// Runs one request: `{ skill, params }`, from the phrase matcher or (phase 5) the brain.
// Registered → enabled → parameters checked → run. Nothing else can run (ADR 0002).
export async function runSkill(request: unknown, deps: EngineDeps): Promise<SkillResult> {
  if (!isRecord(request) || typeof request["skill"] !== "string") {
    return failed("I don't know how to do that yet.");
  }
  const name = request["skill"];
  const skill = deps.registry.find((s) => s.name === name);
  if (skill === undefined) return failed("I don't know how to do that yet.");
  if (!deps.isEnabled(skill.group)) {
    return failed("That skill is turned off. You can turn it on in Skills.");
  }

  const parsed = skill.params.parse(request["params"]);
  if (!parsed.ok) {
    // The schema's reason names parameters and limits; it is for developers, not the user.
    console.error(`Skill ${skill.name} refused its parameters: ${parsed.error}`);
    return failed("I couldn't do that. Try saying it a shorter or simpler way.");
  }

  try {
    return await skill.run(parsed.value as never, deps.ctx);
  } catch (error) {
    // Details stay out of the message (they may hold paths); the name is enough to debug.
    console.error(
      `Skill ${skill.name} failed`,
      error instanceof Error ? error.name : "unknown error",
    );
    return failed("Something went wrong. I couldn't do that.");
  }
}
