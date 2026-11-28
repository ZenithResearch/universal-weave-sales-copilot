import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { salesPlugin } from "./server/sales-plugin.ts";

export default defineConfig({
  plugins: [react(), salesPlugin()],
  cacheDir: ".cache/vite",
  server: {
    host: "127.0.0.1",
    port: 4173
  },
  preview: {
    host: "127.0.0.1",
    port: 4173
  }
});
