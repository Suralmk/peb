import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const page = (file: string): string => fileURLToPath(new URL(file, import.meta.url));

// Two plain pages, no router: Vercel serves features.html as /features (vercel.json).
export default defineConfig({
  appType: "mpa",
  plugins: [react()],
  build: {
    rolldownOptions: {
      input: {
        index: page("index.html"),
        features: page("features.html"),
        notFound: page("404.html"),
      },
    },
  },
});
