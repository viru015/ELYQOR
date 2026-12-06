import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    port: 5173,
    proxy: {
      "/api": process.env.VITE_BACKEND_HTTP || "http://localhost:8080",
      "/ws": {
        target: process.env.VITE_BACKEND_WS || "ws://localhost:8080",
        ws: true,
      },
    },
  },
});
