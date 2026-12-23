// Every skill Peb has, for the Features page. `name` is the skill's id in the app;
// tests/unit/web-site.test.ts fails when this list and the app's registry differ.
export type SiteSkill = { name: string; say: string; reply: string; what: string };
export type SiteGroup = { title: string; skills: readonly SiteSkill[] };

export const GROUPS: readonly SiteGroup[] = [
  {
    title: "Apps",
    skills: [
      {
        name: "open-app",
        say: "Open Spotify",
        reply: "Opened Spotify.",
        what: "Opens any app installed on your computer.",
      },
      {
        name: "close-app",
        say: "Close Telegram",
        reply: "Closed Telegram.",
        what: "Closes an app the same way its ✕ does. It never forces one to quit.",
      },
      {
        name: "switch-to-app",
        say: "Switch to Chrome",
        reply: "Switched to Chrome.",
        what: "Brings an app that is already open to the front.",
      },
    ],
  },
  {
    title: "Folders and files",
    skills: [
      {
        name: "open-folder",
        say: "Open Downloads",
        reply: "Opened Downloads.",
        what: "Opens your usual folders, and any folder you gave a name.",
      },
      {
        name: "open-folder-in-editor",
        say: "Open my portfolio in VS Code",
        reply: "Opened portfolio in VS Code.",
        what: "Opens a project in VS Code or Cursor.",
      },
      {
        name: "find-file",
        say: "Find my CV",
        reply: "Found CV.pdf. It's selected in its folder.",
        what: "Finds a file by part of its name and shows it in its folder.",
      },
    ],
  },
  {
    title: "The web",
    skills: [
      {
        name: "open-link",
        say: "Open github.com",
        reply: "Opened github.com.",
        what: "Opens a web page in your browser.",
      },
      {
        name: "web-search",
        say: "Search YouTube for lo-fi",
        reply: "Searched YouTube for lo-fi.",
        what: "Searches Google, YouTube, GitHub, Wikipedia, Bing or DuckDuckGo.",
      },
    ],
  },
  {
    title: "Sound and screen",
    skills: [
      {
        name: "set-volume",
        say: "Volume to 30",
        reply: "Volume set to 30.",
        what: "Sets the sound to the level you say.",
      },
      {
        name: "change-volume",
        say: "Turn it up",
        reply: "Turned it up.",
        what: "Makes it a bit louder or quieter, or mutes it.",
      },
      {
        name: "brightness",
        say: "Brightness to 50",
        reply: "Brightness set to 50%.",
        what: "Makes the screen brighter or dimmer.",
      },
      {
        name: "screenshot",
        say: "Take a screenshot",
        reply: "Saved a screenshot in Pictures.",
        what: "Saves a picture of your whole screen.",
      },
    ],
  },
  {
    title: "Music and windows",
    skills: [
      {
        name: "media-control",
        say: "Next song",
        reply: "Skipped to the next track.",
        what: "Plays, pauses and skips whatever is playing.",
      },
      {
        name: "window-control",
        say: "Snap it left",
        reply: "Moved the window to the left half.",
        what: "Arranges the window in front, or shows the desktop.",
      },
    ],
  },
  {
    title: "Your computer",
    skills: [
      {
        name: "lock-computer",
        say: "Lock my computer",
        reply: "Locked the computer.",
        what: "Locks the screen before you walk away.",
      },
      {
        name: "battery-status",
        say: "How's my battery?",
        reply: "Your battery is at 72% and charging.",
        what: "Says how much battery is left.",
      },
      {
        name: "open-settings",
        say: "Open Bluetooth settings",
        reply: "Opened Bluetooth settings.",
        what: "Goes straight to a page of Windows Settings.",
      },
      {
        name: "date-time",
        say: "What time is it?",
        reply: "It's 9:41 AM.",
        what: "Says the time or the date.",
      },
    ],
  },
  {
    title: "Time and memory",
    skills: [
      {
        name: "set-timer",
        say: "Remind me in 20 minutes to call mum",
        reply: "I'll remind you to call mum in 20 minutes.",
        what: "Sets a timer or a reminder, up to a day ahead.",
      },
      {
        name: "cancel-timers",
        say: "Cancel my timers",
        reply: "Cancelled 2 timers.",
        what: "Stops every timer and reminder.",
      },
      {
        name: "remember",
        say: "Remember that my sister is Sara",
        reply: "Got it. I'll remember that.",
        what: "Keeps a fact about you. You can see and remove it in Memory.",
      },
      {
        name: "start-work-mode",
        say: "Start work mode",
        reply: "Started work mode.",
        what: "Opens a set of apps and folders you chose, all at once.",
      },
    ],
  },
];
