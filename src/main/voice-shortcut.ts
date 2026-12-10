import { toAccelerator } from "../shared/shortcut";

// The system-wide shortcut that starts listening. A new shortcut replaces the old one only if
// Windows accepts it; otherwise the old one stays.
export function createVoiceShortcut(o: {
  register: (accelerator: string, onPress: () => void) => boolean;
  unregister: (accelerator: string) => void;
  onPress: () => void;
}): { apply: (text: string) => boolean; dispose: () => void } {
  let current: string | undefined;
  return {
    apply: (text) => {
      const accelerator = toAccelerator(text);
      if (accelerator === undefined) return false;
      if (accelerator === current) return true;
      if (!o.register(accelerator, o.onPress)) return false;
      if (current !== undefined) o.unregister(current);
      current = accelerator;
      return true;
    },
    dispose: () => {
      if (current !== undefined) o.unregister(current);
      current = undefined;
    },
  };
}
