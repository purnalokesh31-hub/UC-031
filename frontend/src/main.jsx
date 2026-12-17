import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import { WorkspaceProvider } from "./lib/WorkspaceStore";
import "./index.css";
import "./dashboard.css";
import "./workspace.css";
import "./features.css";
import "./journey.css";
import "./rice.css";
import "./navigation.css";
import "./farmToday.css";
import "./farmWorkspace.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <WorkspaceProvider><App /></WorkspaceProvider>
  </React.StrictMode>
);

if ("serviceWorker" in navigator) {
  const reportOffline = message => {
    window.cropguardOfflineStatus = message;
    window.dispatchEvent(new CustomEvent("cropguard-offline-status", { detail: message }));
  };
  const registerOfflineShell = () => {
    reportOffline("Preparing offline screens…");
    navigator.serviceWorker.register("/workspace-sw.js").then(registration => {
      const observe = worker => {
        if (!worker) return;
        const check = () => {
          if (worker.state === "activated") reportOffline("Offline screens installed");
          if (worker.state === "redundant") reportOffline("Offline screen installation failed · reconnect and reload");
        };
        worker.addEventListener("statechange", check); check();
      };
      observe(registration.installing || registration.waiting || registration.active);
      registration.addEventListener("updatefound", () => observe(registration.installing));
      const urls = performance.getEntriesByType("resource").map(entry => entry.name).filter(name => {
        const url = new URL(name);
        return url.origin === location.origin && /^\/(src\/|assets\/|node_modules\/\.vite\/|@vite\/|@react-refresh)/.test(url.pathname);
      });
      registration.active?.postMessage({ type: "CACHE_VISITED_ASSETS", urls });
    }).catch(error => {
      reportOffline("Offline screens unavailable · export before closing");
      console.warn("Offline screen registration failed:", error.name, error.message);
    });
  };
  // Do not let an external font/image delay installing the local collection shell.
  registerOfflineShell();
} else {
  window.cropguardOfflineStatus = "Offline screens unavailable in this browser";
}
