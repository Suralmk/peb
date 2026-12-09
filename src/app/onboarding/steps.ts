import { LAST_SETUP_STEP, type SetupStep } from "../../shared/settings";

export const nextStep = (step: SetupStep): SetupStep =>
  Math.min(LAST_SETUP_STEP, step + 1) as SetupStep;
export const prevStep = (step: SetupStep): SetupStep => Math.max(0, step - 1) as SetupStep;
