import { defineConfig, loadEnv } from "vite";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { salesPlugin } from "./server/sales-plugin.ts";
import { twilioVoicePlugin } from "./server/twilio-voice.ts";

const workspaceRoot = fileURLToPath(new URL("../../", import.meta.url));

export default defineConfig(({ mode }) => ({
  plugins: [react(), salesPlugin(), twilioVoicePlugin(loadEnv(mode, workspaceRoot, "TWILIO_"))],
  cacheDir: ".cache/vite",
  server: {
    host: "127.0.0.1",
    port: 4173,
    fs: { deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "**/data/private/**"] }
  },
  preview: {
    host: "127.0.0.1",
    port: 4173
  }
}));
