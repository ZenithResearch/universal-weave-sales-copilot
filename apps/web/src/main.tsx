import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./styles/tokens.css";
import "./styles/app.css";
import "./styles/leads.css";
import "./styles/voice.css";
import "./styles/editorial.css";
import "./styles/zenith-tokens.css";
import "./styles/zenith.css";
import "./styles/lead-graph.css";
import "./styles/loom-tree.css";
import "./styles/research.css";
import "./styles/business-workspace.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
