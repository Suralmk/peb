import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:net";
import { availableParallelism } from "node:os";
import { join } from "node:path";
import { app, dialog, globalShortcut, net, Notification, safeStorage, shell } from "electron";
import { createActivityLog } from "./activity";
import { createAssistant } from "./assistant";
import { createBrain } from "./brain";
import { createAppHandlers } from "./app-ipc";
import { registerAppIpc } from "./app-ipc-register";
import { createAppWindowController } from "./app-window";
import { createCapabilities, KNOWN_FOLDERS } from "./capabilities";
import { createWhisperServer, type ServerProcess } from "./capabilities/whisper-server";
import { createEars } from "./ears";
import { conversationFile, createConversation, createConverse } from "./conversation";
import { personalContext } from "../memory/context";
import { replyLanguageRule } from "../shared/hasab";
import { readLocalState, saveLocalStateSafely } from "./local-state";
import { createOrbPresence } from "./orb-presence";
import { createOrbStateController } from "./orb-state";
import { createOrbWindow } from "./orb-window";
import { queryUserNotificationState } from "./os/fullscreen";
import { createFullscreenWatcher } from "./os/fullscreen-rule";
import { createSkillRunner } from "./skill-runner";
import { initStartWithWindows } from "./startup";
import { createJsonStore } from "./store/json-store";
import { createLearner } from "../memory/learning";
import { createKeyStore } from "./store/key-store";
import { downloadFile } from "./download-file";
import { unzip } from "./os/unzip";
import { createTimers, timerMessage } from "./timers";
import { createPiperDownload, createWhisperDownload } from "./whisper-download";
import { createSpeaker } from "./speaker";
import { createVoiceOut } from "./voice-out";
import { runProgram } from "./os/run-program";
import { prewarm, prewarmUrls } from "./prewarm";
import type { ConnectSocket, LiveSocket } from "../providers/live-socket";
import { createHasabVoice } from "../providers/tts/hasab";
import { createTray, type PebTray } from "./tray";
import { createVoice } from "./voice";
import { createVoiceShortcut } from "./voice-shortcut";
import { DEFAULT_MEMORY, upgradeMemory, validateMemory } from "../shared/memory";
import { APP_VOICE_EVENT } from "../shared/bridge";
import type { Pill, VoiceView } from "../shared/voice";
import type { OrbState } from "../shared/orb";
import { DEFAULT_SETTINGS, validateSettings, type OrbLook } from "../shared/settings";
import { runSkill } from "../skills/engine";
import { SKILLS } from "../skills/registry";

// How long a timer's message stays in the orb's pill.
const TIMER_PILL_MS = 6000;

const setLoginItem = (openAtLogin: boolean): void => {
  app.setLoginItemSettings({ openAtLogin });
};

// A free port on 127.0.0.1 for the local Whisper server.
const freePort = (): Promise<number> =>
  new Promise((resolve, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const port = typeof address === "object" && address !== null ? address.port : 0;
      server.close(() => {
        resolve(port);
      });
    });
  });

// Starts a fixed program with an argument array: no shell, no command string.
const startProgram = (exe: string, args: string[]): ServerProcess => {
  const child = spawn(exe, args, { windowsHide: true, stdio: "ignore", shell: false });
  return {
    kill: () => {
      child.kill();
    },
    onExit: (fn) => {
      child.once("exit", fn);
      child.once("error", fn);
    },
  };
};

function start(): void {
  const userData = app.getPath("userData");
  const stateFile = join(userData, "state.json");
  const saved = readLocalState(stateFile);
  const next = initStartWithWindows({ isPackaged: app.isPackaged, state: saved, setLoginItem });
  if (next !== saved) {
    saveLocalStateSafely(stateFile, next, (error) => {
      console.error("Peb could not save its state file", error);
    });
  }

  const settings = createJsonStore(
    join(userData, "settings.json"),
    DEFAULT_SETTINGS,
    validateSettings,
  );
  // Older memory files have no work modes yet; upgradeMemory adds the empty list before checking.
  const memory = createJsonStore(join(userData, "memory.json"), DEFAULT_MEMORY, (value) =>
    validateMemory(upgradeMemory(value)),
  );
  const keys = createKeyStore(join(userData, "keys"), safeStorage);

  const tray: { current?: PebTray } = {};
  const appWindow = createAppWindowController((open) => {
    presence.set("app-window", open);
  });
  const orbWindow = createOrbWindow({
    initialState: "idle",
    initialLook: settings.get().orb,
    initialDoneSound: settings.get().doneSound,
    onClick: appWindow.show,
    onAudio: (samples) => {
      voiceLog(`audio ${(samples.length / 16).toFixed(0)} ms`);
      void voice.audio(samples);
    },
    onProblem: (problem) => {
      voiceLog(`problem ${problem}`);
      voice.problem(problem);
    },
    onAudioChunk: (samples) => {
      voice.chunk(samples);
    },
    onSpoken: (id) => {
      voiceLog(`spoken ${String(id)}`);
      speaker.spoken(id);
    },
  });
  const presence = createOrbPresence(orbWindow.setVisible);

  // "When idle: Hide" keeps the orb out of sight while it waits.
  const applyIdleHide = (look: OrbLook, state: OrbState): void => {
    presence.set("idle-hide", look.idle === "hide" && state === "idle");
  };
  const orbState = createOrbStateController((state) => {
    orbWindow.setState(state);
    applyIdleHide(settings.get().orb, state);
    tray.current?.refresh();
  });
  applyIdleHide(settings.get().orb, orbState.get());

  // Timers and reminders: when one ends, a Windows notification (if allowed in Settings), the done
  // sound and the message in the orb's pill.
  let timerPillHide: ReturnType<typeof setTimeout> | undefined;
  const timers = createTimers({
    file: join(userData, "timers.json"),
    onFire: (label) => {
      const message = timerMessage(label);
      if (settings.get().notifications && Notification.isSupported()) {
        new Notification({ title: "Peb", body: message, silent: true }).show();
      }
      orbState.set("done");
      void speaker.say(message);
      orbWindow.setPill({ mode: "message", text: message });
      if (timerPillHide !== undefined) clearTimeout(timerPillHide);
      timerPillHide = setTimeout(() => {
        orbWindow.setPill(undefined);
      }, TIMER_PILL_MS);
    },
  });
  timers.load();

  // Skills: the engine runs only registered skills whose group is switched on.
  const capabilities = createCapabilities(memory, timers, {
    hideForCapture: orbWindow.hideForCapture,
  });
  capabilities.warm();
  const activity = createActivityLog(join(userData, "activity.json"));
  const skills = createSkillRunner({
    run: (request) =>
      runSkill(request, {
        registry: SKILLS,
        isEnabled: (group) => settings.get().skills[group],
        ctx: capabilities,
      }),
    setOrb: orbState.set,
    log: activity.add,
  });

  // Brain: the chosen LLM picks one enabled skill; the phrase matcher steps in without it.
  const brain = createBrain({
    provider: () => settings.get().brain,
    keyFor: (provider) => keys.read(provider),
    skills: () => SKILLS.filter((s) => settings.get().skills[s.group]),
    // Personal answers (v0.3.0): what Memory holds about the user goes with each request.
    context: () => personalContext(memory.get(), new Date()),
    languageRule: () => {
      const { ears, voice, hasab } = settings.get();
      return replyLanguageRule(ears, voice, hasab.language);
    },
    // Chromium's network stack, so the system proxy settings apply.
    fetch: (input, init) => net.fetch(input instanceof URL ? input.toString() : input, init),
  });
  const assistant = createAssistant({
    brain,
    provider: () => settings.get().brain,
    folderNames: () => [
      ...memory.get().folders.map((f) => f.name),
      ...KNOWN_FOLDERS.map((k) => k.name),
    ],
    run: skills.run,
    setOrb: orbState.set,
    // Learned shortcuts, only while "Keep learning" is on (Memory tab).
    learner: createLearner({
      learned: () => memory.get().learned,
      save: (learned) => {
        const saved = memory.set({ ...memory.get(), learned });
        if (!saved.ok) console.error("Peb could not save what it learned");
      },
      enabled: () => settings.get().learn,
    }),
  });

  // One request, typed on Home or spoken: the assistant answers with the conversation so far, the
  // exchange is kept on this computer for Home and the next requests, and Peb says its answer
  // out loud when a voice is chosen (Settings → Voice).
  const conversation = createConversation({
    store: conversationFile(join(userData, "conversation.json")),
  });
  const converse = createConverse({
    ask: assistant.ask,
    conversation,
    say: (text) => speaker.say(text),
    orb: orbState,
  });

  // Voice: the shortcut opens the microphone, the ears turn speech into words, and the words go
  // to the assistant like a typed request. Local Whisper starts on first use (models/README.md).
  const models = app.isPackaged ? join(userData, "models") : join(app.getAppPath(), "models");
  const whisper = createWhisperServer({
    files: () => ({
      exe: join(models, "whisper", "bin", "whisper-server.exe"),
      model: join(models, "whisper", "ggml-base.en.bin"),
    }),
    exists: existsSync,
    freePort,
    threads: () => Math.max(1, Math.min(4, availableParallelism() - 1)),
    spawn: startProgram,
    probe: (url) =>
      fetch(url, { signal: AbortSignal.timeout(1000) }).then(
        (response) => response.ok,
        () => false,
      ),
    wait: (ms) =>
      new Promise((resolve) => {
        setTimeout(resolve, ms);
      }),
  });
  const whisperDownload = createWhisperDownload({
    dir: join(models, "whisper"),
    download: (url, file, onBytes) =>
      downloadFile((u, signal) => net.fetch(u, { signal }), url, file, onBytes),
    extract: unzip,
    onChange: () => undefined, // The window asks for the state while it shows a download.
  });
  // Chromium's network stack for the internet, so the system proxy settings apply.
  const cloudFetch: typeof fetch = (input, init) =>
    net.fetch(input instanceof URL ? input.toString() : input, init);
  // Live ears and streamed voices: Node's WebSocket. Deepgram's key travels as a subprotocol.
  const connect: ConnectSocket = (url, protocols) =>
    new WebSocket(url, protocols) as unknown as LiveSocket;
  const ears = createEars({
    provider: () => settings.get().ears,
    keyFor: (provider) => keys.read(provider),
    whisperUrl: whisper.url,
    // Node's fetch for the local server on 127.0.0.1.
    localFetch: (input, init) => fetch(input, init),
    cloudFetch,
    hasabLanguage: () => settings.get().hasab.language,
    connect,
  });

  // Peb's voice (v0.2.0): a cloud voice with the user's key, or Piper on this computer, whose
  // files are downloaded on first use like Whisper's.
  const piperDir = join(models, "piper");
  const piperDownload = createPiperDownload({
    dir: piperDir,
    download: (url, file, onBytes) =>
      downloadFile((u, signal) => net.fetch(u, { signal }), url, file, onBytes),
    extract: unzip,
    onChange: () => undefined,
  });
  const voiceOut = createVoiceOut({
    keyFor: (provider) => keys.read(provider),
    cloudFetch,
    hasab: createHasabVoice({ connect, choice: () => settings.get().hasab }),
    piper: {
      files: () => ({
        exe: join(piperDir, "bin", "piper.exe"),
        model: join(piperDir, "en_US-john-medium.onnx"),
        config: join(piperDir, "en_US-john-medium.onnx.json"),
      }),
      exists: existsSync,
      readText: (path) => readFileSync(path, "utf8"),
      run: runProgram,
    },
  });
  let speakerPillHide: ReturnType<typeof setTimeout> | undefined;
  const speaker = createSpeaker({
    provider: () => settings.get().voice,
    synthesize: voiceOut.synthesize,
    play: orbWindow.speak,
    playPiece: orbWindow.speakPiece,
    stopPlaying: orbWindow.stopSpeaking,
    hold: orbState.hold,
    release: orbState.release,
    onProblem: (message) => {
      orbWindow.setPill({ mode: "message", text: message });
      if (speakerPillHide !== undefined) clearTimeout(speakerPillHide);
      speakerPillHide = setTimeout(() => {
        orbWindow.setPill(undefined);
      }, TIMER_PILL_MS);
    },
  });
  // Development builds log each voice step to the terminal, to see where a spoken request stops.
  const voiceLog = (line: string): void => {
    if (!app.isPackaged) console.log(`[voice] ${line}`);
  };
  // Home shows what the pill shows, because the desktop orb is hidden while the window is open.
  let voicePill: Pill | null = null;
  const voiceView = (): VoiceView => ({ state: voice.state(), pill: voicePill });
  const showVoice = (): void => {
    appWindow.send(APP_VOICE_EVENT, voiceView());
  };
  const voice = createVoice({
    setOrb: (state) => {
      voiceLog(`orb ${state}`);
      orbState.set(state);
      showVoice();
    },
    showPill: (pill) => {
      voiceLog(pill === undefined ? "pill hidden" : `pill ${pill.mode}: ${pill.text}`);
      orbWindow.setPill(pill);
      voicePill = pill ?? null;
      showVoice();
    },
    startCapture: () => {
      orbWindow.capture("start");
    },
    stopCapture: () => {
      orbWindow.capture("stop");
    },
    transcribe: ears.transcribe,
    live: ears.live,
    onListen: () => {
      speaker.stop();
      prewarm(cloudFetch, prewarmUrls(settings.get().brain, settings.get().voice));
    },
    ask: converse.respond,
    // Peb listens again after it answers, only while the orb can be seen: never with the main
    // window open or behind a full-screen app.
    followUp: {
      enabled: () =>
        settings.get().followUp &&
        !presence.hiddenBy("app-window") &&
        !presence.hiddenBy("fullscreen"),
      speechDone: converse.speechDone,
    },
  });
  const shortcut = createVoiceShortcut({
    register: (accelerator, onPress) => globalShortcut.register(accelerator, onPress),
    unregister: (accelerator) => {
      globalShortcut.unregister(accelerator);
    },
    onPress: () => {
      voiceLog("shortcut pressed");
      voice.toggle();
    },
  });
  if (!shortcut.apply(settings.get().shortcut)) {
    console.error("Peb could not register its shortcut; another app may have it");
  }

  registerAppIpc(
    createAppHandlers({
      settings,
      memory,
      keys,
      isPackaged: app.isPackaged,
      version: app.getVersion(),
      onOrbLook: (look) => {
        orbWindow.setLook(look);
        applyIdleHide(look, orbState.get());
      },
      applyShortcut: shortcut.apply,
      onDoneSound: orbWindow.setDoneSound,
      setLoginItem,
      pickFolder: async () => {
        const parent = appWindow.window();
        const options = { properties: ["openDirectory" as const] };
        const result = await (parent === undefined
          ? dialog.showOpenDialog(options)
          : dialog.showOpenDialog(parent, options));
        return result.canceled ? undefined : result.filePaths[0];
      },
      openExternal: (url) => shell.openExternal(url),
      closeWindow: appWindow.close,
      runRequest: skills.run,
      assistantAsk: converse.respond,
      conversation: conversation.list,
      clearConversation: conversation.clear,
      recentActivity: activity.recent,
      whisperFiles: whisperDownload.state,
      downloadWhisper: whisperDownload.start,
      voiceFiles: piperDownload.state,
      downloadVoice: piperDownload.start,
      toggleVoice: () => {
        voiceLog("microphone button pressed");
        voice.toggle();
      },
      voiceView,
    }),
    appWindow,
  );

  tray.current = createTray({
    getState: orbState.get,
    onOpen: appWindow.show,
    onQuit: () => {
      app.quit();
    },
    onState: orbState.set,
  });

  const fullscreen = createFullscreenWatcher(queryUserNotificationState, (hidden) => {
    presence.set("fullscreen", hidden);
  });

  app.on("second-instance", appWindow.show);
  app.on("before-quit", () => {
    fullscreen.dispose();
    orbState.dispose();
    shortcut.dispose();
    whisper.stop();
    timers.dispose();
  });

  // Until setup is finished, Peb opens its window by itself.
  if (!settings.get().setup.completed) appWindow.show();
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  // Must match appId in electron-builder.yml: Windows shows the notifications of the installed
  // app (timers) only under that id.
  app.setAppUserModelId("app.peb.desktop");
  // Peb lives in the tray: closing the main window never quits. Only "Quit Peb" does.
  app.on("window-all-closed", () => undefined);
  app
    .whenReady()
    .then(start)
    .catch((error: unknown) => {
      // Never leave a silent process behind: without the orb and tray there is no way to quit.
      console.error("Peb could not start", error);
      app.exit(1);
    });
}
