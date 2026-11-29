import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Plain CSS is used; ignore any old repository-level Tailwind/PostCSS setup.
export default defineConfig({
  plugins: [react()],
  css: { postcss: { plugins: [] } },
});
