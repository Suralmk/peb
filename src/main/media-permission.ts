// Which page may use what. The microphone is for the orb window only, audio only. Permissions
// that reach outside the app (screen, camera, location, devices) are refused for every page;
// the rest keep Electron's default.

const ALWAYS_REFUSED = new Set([
  "display-capture",
  "geolocation",
  "geolocation-approximate",
  "hid",
  "serial",
  "usb",
  "midi",
  "midiSysex",
  "openExternal",
]);

export function allowPermission(r: {
  fromOrb: boolean;
  permission: string;
  mediaTypes?: readonly string[] | undefined;
}): boolean {
  if (r.permission === "media") {
    const types = r.mediaTypes ?? [];
    return r.fromOrb && types.length > 0 && types.every((t) => t === "audio");
  }
  return !ALWAYS_REFUSED.has(r.permission);
}
