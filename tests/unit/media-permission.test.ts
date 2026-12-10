import { describe, expect, it } from "vitest";
import { allowPermission } from "../../src/main/media-permission";

describe("allowPermission", () => {
  it("lets the orb window use the microphone", () => {
    expect(allowPermission({ fromOrb: true, permission: "media", mediaTypes: ["audio"] })).toBe(
      true,
    );
  });

  it("never the camera, and never the microphone for any other page", () => {
    expect(
      allowPermission({ fromOrb: true, permission: "media", mediaTypes: ["audio", "video"] }),
    ).toBe(false);
    expect(allowPermission({ fromOrb: true, permission: "media", mediaTypes: ["video"] })).toBe(
      false,
    );
    expect(allowPermission({ fromOrb: true, permission: "media", mediaTypes: [] })).toBe(false);
    expect(allowPermission({ fromOrb: false, permission: "media", mediaTypes: ["audio"] })).toBe(
      false,
    );
  });

  it("leaves other permissions as Electron decides them", () => {
    expect(allowPermission({ fromOrb: false, permission: "clipboard-sanitized-write" })).toBe(true);
  });

  it("refuses screen capture and the like outright", () => {
    expect(allowPermission({ fromOrb: true, permission: "display-capture" })).toBe(false);
    expect(allowPermission({ fromOrb: false, permission: "geolocation" })).toBe(false);
  });
});
