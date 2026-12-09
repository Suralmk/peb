import type { SkillGroupId } from "../shared/skills-catalog";
import type { ParamsSchema } from "./schema";
import type { Capabilities } from "./capabilities";

// The skill contract (CLAUDE.md §8). One file per skill; registered in registry.ts.
export type SkillResult = { ok: boolean; message: string };

export type SkillContext = Capabilities;

export type Skill<P> = {
  // Unique, stable, kebab-case.
  name: string;
  // The skill group in setup and the Skills tab that switches it on and off.
  group: SkillGroupId;
  // One plain sentence the brain reads to decide when to use it.
  description: string;
  examples: readonly string[];
  params: ParamsSchema<P>;
  // Receives only validated parameters. Uses capabilities, never OS APIs directly.
  run: (params: P, ctx: SkillContext) => Promise<SkillResult>;
};

export const done = (message: string): SkillResult => ({ ok: true, message });
export const failed = (message: string): SkillResult => ({ ok: false, message });

// A skill of any parameter type, as the registry and engine hold it. The engine only ever calls
// `run` with the value its own `params` schema produced.
export type AnySkill = Omit<Skill<unknown>, "run"> & {
  run: (params: never, ctx: SkillContext) => Promise<SkillResult>;
};

// Keeps each skill's own parameter type while letting the registry hold them together.
export function defineSkill<P>(skill: Skill<P>): Skill<P> {
  return skill;
}
