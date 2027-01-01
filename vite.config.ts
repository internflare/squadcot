import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import { fileURLToPath } from "url";

// ES Module equivalent of __dirname
const __dirname = path.dirname(fileURLToPath(import.meta.url));

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
    // Use Bun's module resolution order for compatibility
    extensions: [".tsx", ".jsx", ".ts", ".mjs", ".js", ".cjs", ".json"],
  },
  css: {
    postcss: "./postcss.config.js",
  },
  server: {
    port: 5180,
    proxy: {
      // Local dev talks to the Internflare gateway; production uses VITE_API_URL directly.
      "/api": { target: "http://localhost:3000", changeOrigin: false, xfwd: true },
      "/socket.io": { target: "http://localhost:3000", ws: true, changeOrigin: false, xfwd: true },
    },
  },
});
