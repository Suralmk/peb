import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "electron-vite";

export default defineConfig({
  main: {},
  preload: {
    build: {
      // Sandboxed preload scripts cannot be ES modules, so the preload is built as CommonJS.
      rolldownOptions: {
        output: { format: "cjs", entryFileNames: "[name].cjs" },
      },
    },
  },
  renderer: {
    root: "src/app",
    build: {
      rolldownOptions: { input: resolve(import.meta.dirname, "src/app/index.html") },
    },
    plugins: [react()],
  },
});
