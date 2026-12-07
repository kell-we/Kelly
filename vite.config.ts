import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

const dir = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@shared": dir("./src/shared"),
      "@customer": dir("./src/customer"),
      "@admin": dir("./src/admin"),
    },
  },
});
