import { existsSync, mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createKeyStore } from "../../src/main/store/key-store";

// Stand-in for Electron safeStorage: flips every byte so the file never contains the key.
const flip = (b: Buffer): Buffer => Buffer.from(b.map((x) => x ^ 0x5a));
const fakeCrypto = (available = true) => ({
  isEncryptionAvailable: () => available,
  encryptString: (s: string) => flip(Buffer.from(s, "utf8")),
  decryptString: (b: Buffer) => flip(b).toString("utf8"),
});
const tempDir = (): string => join(mkdtempSync(join(tmpdir(), "peb-keys-")), "keys");
const KEY = "sk-test-1234567890";

describe("createKeyStore", () => {
  it("stores the key encrypted, never as plain text", () => {
    const dir = tempDir();
    const keys = createKeyStore(dir, fakeCrypto());
    expect(keys.set("openai", KEY).ok).toBe(true);
    const file = join(dir, readdirSync(dir)[0] ?? "");
    expect(readFileSync(file, "utf8")).not.toContain(KEY);
    expect(keys.has("openai")).toBe(true);
    expect(keys.read("openai")).toBe(KEY);
  });

  it("clears a key", () => {
    const dir = tempDir();
    const keys = createKeyStore(dir, fakeCrypto());
    keys.set("openai", KEY);
    keys.clear("openai");
    expect(keys.has("openai")).toBe(false);
    expect(keys.read("openai")).toBeUndefined();
  });

  it("rejects a provider name that could escape the folder", () => {
    expect(createKeyStore(tempDir(), fakeCrypto()).set("../x", KEY).ok).toBe(false);
  });

  it("rejects keys that are too short or contain spaces", () => {
    const keys = createKeyStore(tempDir(), fakeCrypto());
    expect(keys.set("openai", "short").ok).toBe(false);
    expect(keys.set("openai", "sk test 1234567").ok).toBe(false);
  });

  it("refuses to store anything when encryption is unavailable", () => {
    const dir = tempDir();
    expect(createKeyStore(dir, fakeCrypto(false)).set("openai", KEY).ok).toBe(false);
    expect(existsSync(dir) && readdirSync(dir).length > 0).toBe(false);
  });
});
