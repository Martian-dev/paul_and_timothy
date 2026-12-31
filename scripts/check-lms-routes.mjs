// Inspect the actual Vercel output after a website build. No requests or credentials.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const mode = process.argv[2];
assert.ok(["on", "off"].includes(mode), "Pass on or off for the expected LMS proxy state");
const { routes } = JSON.parse(readFileSync(".vercel/output/config.json", "utf8"));
const origin = "https://pandtcourses.vercel.app";

function destination(path) {
  for (const route of routes) {
    if (!route.src || !route.dest || route.continue) continue;
    const pattern = new RegExp("^(?:" + route.src + ")$");
    if (pattern.test(path)) return path.replace(pattern, route.dest);
  }
}

for (const path of [
  "/learn",
  "/learn/",
  "/learn/courses/bible-explosion",
  "/learn/courses/kingdom-shakers",
  "/learn/_next/static/chunks/main.js",
  "/learn/logo_colored_text.webp",
  "/learn/dashboard",
  "/learn/admin/analytics",
  "/learn/api/razorpay/webhook",
  "/learn/api/internal/cron/sweep",
]) {
  assert.equal(destination(path), mode === "on" ? origin + path : "/__server", path);
}
for (const path of [
  "/",
  "/learning",
  "/courses",
  "/account",
  "/sign-in",
  "/api/razorpay/webhook",
]) {
  assert.equal(destination(path), "/__server", path);
}
assert.equal(destination("/_vercel/cron"), "/_vercel/cron");
console.log("Verified Vercel routes with the LMS proxy " + mode);
