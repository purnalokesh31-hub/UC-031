import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { writeOfflineShell } from "./build/offlineShell.js";

function offlineShell() {
  let config;
  return { name: "complete-offline-shell", apply: "build",
    configResolved(value) { config = value; },
    closeBundle() {
      writeOfflineShell(resolve(config.root, config.build.outDir), readFileSync(resolve(config.root, "public/workspace-sw.js"), "utf8"));
    },
  };
}

export default defineConfig({
  plugins: [react(), offlineShell()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return "react-vendor";
          if (id.includes("node_modules/recharts") || id.includes("node_modules/d3-") ||
              id.includes("node_modules/victory-vendor")) return "charts";
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://127.0.0.1:8000",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ""),
      },
    },
  },
});
