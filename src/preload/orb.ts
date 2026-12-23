import { contextBridge, ipcRenderer } from "electron";
import type { OrbBridge } from "../shared/bridge";
import { IPC } from "../shared/ipc";
import { isOrbState } from "../shared/orb";
import { DONE_SOUNDS, isOrbLook, type Settings } from "../shared/settings";
import { isCaptureCommand, isPill, isSpeechId, isSpeechLine, isSpeechPiece } from "../shared/voice";

const isDoneSound = (v: unknown): v is Settings["doneSound"] =>
  typeof v === "string" && (DONE_SOUNDS as readonly string[]).includes(v);

const bridge: OrbBridge = {
  orb: {
    onState: (callback) => {
      ipcRenderer.on(IPC.orbState, (_event, state: unknown) => {
        if (isOrbState(state)) callback(state);
      });
    },
    onVisible: (callback) => {
      ipcRenderer.on(IPC.orbVisible, (_event, visible: unknown) => {
        if (typeof visible === "boolean") callback(visible);
      });
    },
    onLook: (callback) => {
      ipcRenderer.on(IPC.orbLook, (_event, look: unknown) => {
        if (isOrbLook(look)) callback(look);
      });
    },
    hover: (area) => {
      ipcRenderer.send(IPC.orbHover, area);
    },
    click: () => {
      ipcRenderer.send(IPC.orbClick);
    },
    onPill: (callback) => {
      ipcRenderer.on(IPC.orbPill, (_event, pill: unknown) => {
        if (pill === null || isPill(pill)) callback(pill);
      });
    },
    onCapture: (callback) => {
      ipcRenderer.on(IPC.orbCapture, (_event, command: unknown) => {
        if (isCaptureCommand(command)) callback(command);
      });
    },
    onSound: (callback) => {
      ipcRenderer.on(IPC.orbSound, (_event, sound: unknown) => {
        if (isDoneSound(sound)) callback(sound);
      });
    },
    audio: (samples) => {
      ipcRenderer.send(IPC.orbAudio, samples);
    },
    audioChunk: (samples) => {
      ipcRenderer.send(IPC.orbAudioChunk, samples);
    },
    onSpeak: (callback) => {
      ipcRenderer.on(IPC.orbSpeak, (_event, line: unknown) => {
        if (isSpeechLine(line)) callback(line);
      });
    },
    onSpeakPiece: (callback) => {
      ipcRenderer.on(IPC.orbSpeakPiece, (_event, piece: unknown) => {
        if (isSpeechPiece(piece)) callback(piece);
      });
    },
    onSpeakStop: (callback) => {
      ipcRenderer.on(IPC.orbSpeakStop, () => {
        callback();
      });
    },
    spoken: (id) => {
      if (isSpeechId(id)) ipcRenderer.send(IPC.orbSpoken, id);
    },
    problem: (problem) => {
      ipcRenderer.send(IPC.orbProblem, problem);
    },
  },
};

contextBridge.exposeInMainWorld("peb", bridge);
