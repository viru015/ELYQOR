import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

const DEFAULT_DEV_HTTP = "https://elyqor-backend-oregon-test.onrender.com";
const DEFAULT_DEV_WS = "wss://elyqor-backend-oregon-test.onrender.com";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const rawHttpTarget = env.VITE_BACKEND_HTTP || env.VITE_API_BASE || DEFAULT_DEV_HTTP;
  const httpTarget = rawHttpTarget.trim().replace(/\/+$/, "").replace(/\/api$/, "") || DEFAULT_DEV_HTTP;

  const rawWsTarget =
    env.VITE_BACKEND_WS ||
    env.VITE_WS_BASE ||
    httpTarget.replace(/^https:\/\//i, "wss://").replace(/^http:\/\//i, "ws://") ||
    DEFAULT_DEV_WS;
  const wsTarget = rawWsTarget.trim().replace(/\/+$/, "").replace(/\/ws$/, "") || DEFAULT_DEV_WS;

  return {
    plugins: [react()],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    server: {
      port: 5173,
      proxy: {
        "/api": {
          target: httpTarget,
          changeOrigin: true,
          secure: true,
        },
        "/ws": {
          target: wsTarget,
          ws: true,
          changeOrigin: true,
          secure: true,
        },
      },
    },
  };
});
