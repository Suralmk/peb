import { existsSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { fail, ok, type Result } from "../../shared/result";
import { writeFileAtomic } from "./atomic-write";

export type Encryption = {
  isEncryptionAvailable: () => boolean;
  encryptString: (plain: string) => Buffer;
  decryptString: (encrypted: Buffer) => string;
};

export type KeyStore = {
  set: (provider: string, key: string) => Result<true>;
  clear: (provider: string) => void;
  has: (provider: string) => boolean;
  // Main process only: never exposed to a window.
  read: (provider: string) => string | undefined;
};

const PROVIDER = /^[a-z-]{2,20}$/;
const KEY = /^\S{8,500}$/;

// API keys, encrypted by the operating system (Electron safeStorage), one file per provider.
// Keys are never written in plain text and never logged.
export function createKeyStore(dir: string, crypto: Encryption): KeyStore {
  const fileFor = (provider: string): string | undefined =>
    PROVIDER.test(provider) ? join(dir, `${provider}.bin`) : undefined;

  return {
    set: (provider, key) => {
      const file = fileFor(provider);
      if (file === undefined) return fail("unknown provider");
      if (!KEY.test(key)) return fail("That doesn't look like an API key.");
      if (!crypto.isEncryptionAvailable()) {
        return fail("I can't store keys safely on this computer right now.");
      }
      try {
        writeFileAtomic(file, crypto.encryptString(key));
      } catch {
        return fail("I couldn't save the key.");
      }
      return ok(true);
    },
    clear: (provider) => {
      const file = fileFor(provider);
      if (file !== undefined) rmSync(file, { force: true });
    },
    has: (provider) => {
      const file = fileFor(provider);
      return file !== undefined && existsSync(file);
    },
    read: (provider) => {
      const file = fileFor(provider);
      if (file === undefined || !existsSync(file)) return undefined;
      try {
        return crypto.decryptString(readFileSync(file));
      } catch {
        return undefined;
      }
    },
  };
}
