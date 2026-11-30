import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Link previews need an absolute address. Vercel provides it automatically at build
// time; set SITE_URL in Vercel's environment variables to override (e.g. a custom domain).
function siteUrl() {
  const raw = process.env.SITE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "");
  return raw.replace(/\/+$/, "");
}

const shareMeta = {
  name: "share-meta",
  transformIndexHtml(html) {
    const url = siteUrl();
    return url
      ? html.replaceAll("__SITE_URL__", url)
      : html.replace(/\s*<meta property="og:url"[^>]*>/, "").replaceAll("__SITE_URL__", "");
  },
};

// Plain CSS is used; ignore any old repository-level Tailwind/PostCSS setup.
export default defineConfig({
  plugins: [react(), shareMeta],
  css: { postcss: { plugins: [] } },
  // The map engine is lazy-loaded only when a map is opened.
  build: { chunkSizeWarningLimit: 1200 },
});
