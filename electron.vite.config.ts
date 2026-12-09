import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "electron-vite";

const root = import.meta.dirname;

export default defineConfig({
  main: {},
  preload: {
    build: {
      // Sandboxed preload scripts cannot be ES modules, so the preloads are built as CommonJS.
      rolldownOptions: {
        input: {
          app: resolve(root, "src/preload/app.ts"),
          orb: resolve(root, "src/preload/orb.ts"),
        },
        output: { format: "cjs", entryFileNames: "[name].cjs" },
      },
    },
  },
  renderer: {
    root: resolve(root, "src"),
    build: {
      rolldownOptions: {
        input: {
          app: resolve(root, "src/app/index.html"),
          orb: resolve(root, "src/orb/index.html"),
        },
      },
    },
    plugins: [react()],
  },
});
