# src/main

Electron main process: creating the orb window (transparent, frameless, always on top, bottom
center above the taskbar) and the main app window, the tray icon, start with Windows, single
instance lock and IPC handlers. Skills run from here, never from a renderer.
