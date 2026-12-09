import "./styles/fonts.css";
import "./styles/tokens.css";
import "./styles/base.css";
import "./components/components.css";
import "./components/layout.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app";
import { StoreProvider } from "./store";

const root = document.getElementById("root");
if (root === null) throw new Error("Root element missing");

createRoot(root).render(
  <StrictMode>
    <StoreProvider>
      <App />
    </StoreProvider>
  </StrictMode>,
);
