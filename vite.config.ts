import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

const dir = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  // GitHub Pages serves the site from /Kelly/ (BASE_PATH is set in .github/workflows/pages.yml); locally it is /.
  base: process.env.BASE_PATH || "/",
  plugins: [react()],
  resolve: {
    alias: {
      "@shared": dir("./src/shared"),
      "@customer": dir("./src/customer"),
      "@admin": dir("./src/admin"),
    },
  },
});
