import { batteryStatus } from "./battery-status";
import { brightness } from "./brightness";
import { cancelTimers } from "./cancel-timers";
import { changeVolume } from "./change-volume";
import { closeApp } from "./close-app";
import { dateTime } from "./date-time";
import { findFile } from "./find-file";
import { lockComputer } from "./lock-computer";
import { mediaControl } from "./media-control";
import { openApp } from "./open-app";
import { openFolder } from "./open-folder";
import { openFolderInEditor } from "./open-folder-in-editor";
import { openLink } from "./open-link";
import { openSettings } from "./open-settings";
import { remember } from "./remember";
import { screenshot } from "./screenshot";
import { setTimer } from "./set-timer";
import { setVolume } from "./set-volume";
import type { AnySkill } from "./skill";
import { startWorkMode } from "./start-work-mode";
import { switchToApp } from "./switch-to-app";
import { webSearch } from "./web-search";
import { windowControl } from "./window-control";

// Every skill Peb has. Nothing outside this list can run (ADR 0002).
export const SKILLS: readonly AnySkill[] = [
  openApp,
  closeApp,
  switchToApp,
  openFolder,
  openFolderInEditor,
  openLink,
  webSearch,
  findFile,
  setVolume,
  changeVolume,
  lockComputer,
  mediaControl,
  windowControl,
  setTimer,
  cancelTimers,
  startWorkMode,
  remember,
  // v0.3.1
  dateTime,
  batteryStatus,
  openSettings,
  screenshot,
  brightness,
];
