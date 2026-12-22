import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "url";

const fromConfigDirectory = (relativePath: string) =>
  fileURLToPath(new URL(relativePath, import.meta.url));

export default defineConfig({
  plugins: [
    react(),
  ],
  resolve: {
    alias: {
      "@": fromConfigDirectory("./client/src"),
      "@shared": fromConfigDirectory("./shared"),
      "@assets": fromConfigDirectory("./attached_assets"),
    },
  },
  root: fromConfigDirectory("./client"),
  build: {
    outDir: fromConfigDirectory("./dist/public"),
    emptyOutDir: true,
  },
 server: {
    fs: {
      strict: true,
      deny: ["**/.*"],
    },
    proxy: {
      "/api": {
        target: "http://localhost:5000",
        changeOrigin: true,
      },
    },
  },
}); 
