import { app, BrowserWindow, ipcMain, screen } from "electron";
import {
  isCaptureProblem,
  isSpeechId,
  type CaptureCommand,
  type CaptureProblem,
} from "../shared/voice";
import { IPC } from "../shared/ipc";
import type { OrbState } from "../shared/orb";
import type { OrbLook, Settings } from "../shared/settings";
import type { Pill } from "../shared/voice";
import { allowPermission } from "./media-permission";
import { computeOrbBounds } from "./orb-bounds";
import { createHoverTracker, parseHitArea } from "./orb-hover";
import { createOrbVisibility } from "./orb-visibility";
import { parseSpeechAudio } from "./speech-audio";
import { loadRendererPage, preloadPath } from "./renderer-page";
import { createOrbWindowOptions } from "./window-options";

export type OrbWindow = {
  setState: (state: OrbState) => void;
  setVisible: (visible: boolean) => void;
  // Makes the orb see-through for a moment, so a screenshot doesn't show it (v0.3.1).
  hideForCapture: (hidden: boolean) => void;
  setLook: (look: OrbLook) => void;
  setPill: (pill: Pill | undefined) => void;
  capture: (command: CaptureCommand) => void;
  setDoneSound: (sound: Settings["doneSound"]) => void;
  speak: (id: number, audio: Uint8Array) => void;
  speakPiece: (piece: { id: number; sampleRate: number; audio: Uint8Array; last: boolean }) => void;
  stopSpeaking: () => void;
};

export function createOrbWindow(o: {
  initialState: OrbState;
  initialLook: OrbLook;
  initialDoneSound: Settings["doneSound"];
  onClick: () => void;
  onAudio: (samples: Int16Array) => void;
  onProblem: (problem: CaptureProblem) => void;
  onAudioChunk: (samples: Int16Array) => void;
  onSpoken: (id: number) => void;
}): OrbWindow {
  const window = new BrowserWindow(createOrbWindowOptions(preloadPath("orb")));
  let state = o.initialState;
  let look = o.initialLook;
  let doneSound = o.initialDoneSound;
  const send = (channel: string, value: unknown): void => {
    if (!window.isDestroyed()) window.webContents.send(channel, value);
  };

  // The microphone is for this window only, audio only (see media-permission.ts).
  window.webContents.session.setPermissionRequestHandler(
    (contents, permission, callback, details) => {
      const mediaTypes = "mediaTypes" in details ? details.mediaTypes : undefined;
      callback(
        allowPermission({ fromOrb: contents === window.webContents, permission, mediaTypes }),
      );
    },
  );
  const hover = createHoverTracker({
    cursor: () => screen.getCursorScreenPoint(),
    windowBounds: () => window.getBounds(),
    setInteractive: (interactive) => {
      if (window.isDestroyed()) return;
      if (interactive) window.setIgnoreMouseEvents(false);
      else passClicksThrough();
    },
    every: (fn, ms) => {
      const timer = setInterval(fn, ms);
      return () => {
        clearInterval(timer);
      };
    },
  });
  window.on("closed", hover.stop);

  const visibility = createOrbVisibility({
    hide: () => {
      if (!window.isDestroyed()) window.hide();
    },
    showInactive: () => {
      if (!window.isDestroyed()) window.showInactive();
    },
    sendVisible: (visible) => {
      if (window.isDestroyed()) return;
      // The cursor is watched only while the orb shows.
      if (visible) hover.start();
      else hover.stop();
      window.webContents.send(IPC.orbVisible, visible);
    },
  });

  const place = (): void => {
    if (window.isDestroyed()) return;
    window.setBounds(computeOrbBounds(screen.getPrimaryDisplay().workArea, look.position));
  };
  // Main watches the cursor itself (orb-hover.ts), so the page needs no forwarded mouse moves.
  const passClicksThrough = (): void => {
    window.setIgnoreMouseEvents(true);
  };

  place();
  passClicksThrough();
  hover.start();
  screen.on("display-metrics-changed", place);
  screen.on("display-added", place);
  screen.on("display-removed", place);

  // Only messages from this window's own page are accepted, and only with valid values.
  ipcMain.on(IPC.orbHover, (event, value: unknown) => {
    const area = parseHitArea(value);
    if (event.sender !== window.webContents || area === undefined) return;
    hover.area(area);
  });
  ipcMain.on(IPC.orbClick, (event) => {
    if (event.sender !== window.webContents || !visibility.get()) return;
    o.onClick();
  });
  // Voice works while the orb is hidden too (for example behind the main window).
  ipcMain.on(IPC.orbAudio, (event, value: unknown) => {
    if (event.sender !== window.webContents) return;
    const samples = parseSpeechAudio(value);
    if (samples === undefined) o.onProblem("no-speech");
    else o.onAudio(samples);
  });
  ipcMain.on(IPC.orbAudioChunk, (event, value: unknown) => {
    if (event.sender !== window.webContents) return;
    const samples = parseSpeechAudio(value);
    if (samples !== undefined) o.onAudioChunk(samples);
  });
  ipcMain.on(IPC.orbSpoken, (event, value: unknown) => {
    if (event.sender !== window.webContents || !isSpeechId(value)) return;
    o.onSpoken(value);
  });
  ipcMain.on(IPC.orbProblem, (event, value: unknown) => {
    if (event.sender !== window.webContents || !isCaptureProblem(value)) return;
    o.onProblem(value);
  });

  // Development builds show the orb window's log in the terminal.
  if (!app.isPackaged) {
    window.webContents.on("console-message", (details) => {
      console.log(`[orb] ${details.message}`);
    });
  }

  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  window.webContents.on("will-navigate", (event) => {
    event.preventDefault();
  });
  window.webContents.on("did-finish-load", () => {
    window.webContents.send(IPC.orbState, state);
    window.webContents.send(IPC.orbVisible, visibility.get());
    window.webContents.send(IPC.orbLook, look);
    window.webContents.send(IPC.orbSound, doneSound);
  });
  window.once("ready-to-show", () => {
    window.showInactive();
  });

  loadRendererPage(window, "orb");

  return {
    setState: (next) => {
      state = next;
      if (!window.isDestroyed()) window.webContents.send(IPC.orbState, next);
    },
    setVisible: visibility.set,
    hideForCapture: (hidden) => {
      if (!window.isDestroyed()) window.setOpacity(hidden ? 0 : 1);
    },
    setLook: (next) => {
      const moved = next.position !== look.position;
      look = next;
      if (window.isDestroyed()) return;
      if (moved) place();
      window.webContents.send(IPC.orbLook, next);
    },
    setPill: (pill) => {
      send(IPC.orbPill, pill ?? null);
    },
    capture: (command) => {
      send(IPC.orbCapture, command);
    },
    setDoneSound: (sound) => {
      doneSound = sound;
      send(IPC.orbSound, sound);
    },
    speak: (id, audio) => {
      // A plain ArrayBuffer copy: structured clone sends it whole to the page.
      send(IPC.orbSpeak, { id, audio: audio.slice().buffer });
    },
    speakPiece: ({ id, sampleRate, audio, last }) => {
      send(IPC.orbSpeakPiece, { id, sampleRate, audio: audio.slice().buffer, last });
    },
    stopSpeaking: () => {
      send(IPC.orbSpeakStop, null);
    },
  };
}
