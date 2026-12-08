import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./index.css";

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    const isDevServer =
      location.port === "5173" ||
      location.port === "5174" ||
      location.hostname === "localhost" ||
      location.hostname === "127.0.0.1";
    if (isDevServer) {
      // Never let a cached Service Worker serve stale code/models during development!
      void navigator.serviceWorker.getRegistrations().then((regs) => {
        for (const r of regs) void r.unregister();
      });
      if ("caches" in window) {
        void caches.keys().then((keys) => {
          for (const k of keys) void caches.delete(k);
        });
      }
    } else {
      void navigator.serviceWorker.register("./sw.js").catch(() => {
        /* Service Worker registration skipped in unsupported context */
      });
    }
  });
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
