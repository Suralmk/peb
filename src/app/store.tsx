import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Memory } from "../shared/memory";
import type { Result } from "../shared/result";
import type { Settings } from "../shared/settings";
import { peb } from "./peb";

type Store = {
  settings: Settings;
  memory: Memory;
  updateSettings: (patch: object) => Promise<Result<Settings>>;
  updateMemory: (patch: object) => Promise<Result<Memory>>;
  forgetEverything: () => Promise<Result<Memory>>;
};

const StoreContext = createContext<Store | null>(null);

// Settings and memory live in the main process; the window keeps the last saved copy. A change
// shows only once the main process has accepted and saved it.
export function StoreProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [memory, setMemory] = useState<Memory | null>(null);

  useEffect(() => {
    void Promise.all([peb.settingsGet(), peb.memoryGet()]).then(([s, m]) => {
      setSettings(s);
      setMemory(m);
    });
  }, []);

  const updateSettings = useCallback(async (patch: object) => {
    const result = await peb.settingsUpdate(patch);
    if (result.ok) setSettings(result.value);
    return result;
  }, []);

  const updateMemory = useCallback(async (patch: object) => {
    const result = await peb.memoryUpdate(patch);
    if (result.ok) setMemory(result.value);
    return result;
  }, []);

  const forgetEverything = useCallback(async () => {
    const result = await peb.memoryForgetAll();
    if (result.ok) setMemory(result.value);
    return result;
  }, []);

  const value = useMemo(
    () =>
      settings === null || memory === null
        ? null
        : { settings, memory, updateSettings, updateMemory, forgetEverything },
    [settings, memory, updateSettings, updateMemory, forgetEverything],
  );

  return value === null ? null : <StoreContext value={value}>{children}</StoreContext>;
}

export function useStore(): Store {
  const store = use(StoreContext);
  if (store === null) throw new Error("useStore must be used inside StoreProvider");
  return store;
}
