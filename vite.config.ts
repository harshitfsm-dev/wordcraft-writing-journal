import { defineConfig, loadEnv } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsConfigPaths from "vite-tsconfig-paths";
import { nitro } from "nitro/vite";

export default defineConfig(({ command, mode }) => ({
  plugins: [
    tsConfigPaths(),
    tailwindcss(),
    tanstackStart({
      // Use src/server.ts (our SSR error wrapper) as the server entry.
      server: { entry: "server" },
    }),
    viteReact(),
    // Nitro produces the production server bundle; it isn't needed in dev.
    ...(command === "build" ? [nitro()] : []),
  ],
  server: {
    // The API only accepts cookie-bearing browser requests from the origins in its CORS_ALLOWED_ORIGINS (default includes 3000).
    port: 3000,
    strictPort: true,
    // Same-origin calls to /api reach the backend without needing CORS on it.
    proxy: { "/api": { target: loadEnv(mode, process.cwd(), "")["API_PROXY_TARGET"] || "http://localhost:8080", changeOrigin: true } },
  },
  resolve: {
    dedupe: ["react", "react-dom", "@tanstack/react-router", "@tanstack/react-start"],
  },
}));
