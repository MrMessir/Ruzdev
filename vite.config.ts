import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Vite сам отдаёт index.html для любых путей в dev и preview,
// поэтому клиентская маршрутизация (/login, /app, ...) работает без доп. настройки.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  worker: {
    format: "es",
  },
  server: {
    proxy: {
      "/api": "http://127.0.0.1:3001",
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules/@codemirror/") || id.includes("node_modules/@lezer/") || id.includes("node_modules/codemirror/")) {
            return "codemirror";
          }
        },
      },
    },
  },
});
