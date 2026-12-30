// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { loadEnv } from "vite";
import { homedir } from "node:os";
import { join } from "node:path";

// Keep the upstream fixed. The website can verify /learn before advertising it.
const learningOrigin = "https://pandtcourses.vercel.app/learn";

// Vercel is the production target; Lovable builds still force their own preset.
const nitro = {
  preset: "vercel",
  routeRules:
    process.env.LMS_PROXY_ENABLED === "true"
      ? {
          "/learn": { proxy: learningOrigin },
          "/learn/**": { proxy: learningOrigin + "/**" },
        }
      : {},
  experimental: { tasks: true },
  tasks: {
    "razorpay:reconcile": {
      handler: join(process.cwd(), "src/tasks/razorpay-reconcile.ts"),
      description: "Reconcile unresolved Razorpay payment attempts",
    },
    "google-sheets:sync": {
      handler: join(process.cwd(), "src/tasks/google-sheets-sync.ts"),
      description: "Retry pending Google Sheets admin-view updates",
    },
  },
  scheduledTasks: {
    "0 3 * * *": ["razorpay:reconcile", "google-sheets:sync"],
  },
};

export default defineConfig({
  vite: {
    // Keep Vite's mutable optimizer cache off both the WSL-mounted Windows
    // drive (where atomic renames can be locked) and the size-limited /tmp.
    cacheDir: join(homedir(), ".cache", "paul-and-timothy-vite"),
    server: {
      // Local integration uses the same path as the production website rewrite.
      proxy:
        loadEnv("development", process.cwd(), "VITE_LMS_").VITE_LMS_ENABLED === "true"
          ? {
              "^/learn(?:/|[?]|$)": {
                target: "http://localhost:3002",
                headers: { "x-pttc-site": "preview" },
                ws: true,
              },
            }
          : undefined,
      // Files live on /mnt/c (Windows drive via WSL); inotify events don't fire
      // there, so the dev server never sees changes without polling.
      watch: { usePolling: true },
      // Allow the current ngrok hostname to proxy browser/webhook requests locally.
      allowedHosts: ["claw-headdress-guts.ngrok-free.dev"],
    },
  },
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
  nitro,
});
