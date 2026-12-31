// Enable only after the /learn reverse proxy and the public course are ready.
export const learningEnabled = import.meta.env.VITE_LMS_ENABLED === "true";
export const myCourses = "/learn/dashboard";
const bibleExplosion = "/learn/courses/bible-explosion";
const kingdomShakers = "/learn/courses/kingdom-shakers";
export const learningCourses = [bibleExplosion, kingdomShakers];

export function arrivedFromLearning() {
  return (
    typeof document !== "undefined" && document.referrer.startsWith(location.origin + "/learn/")
  );
}

export function learningHref(slug: string) {
  if (!learningEnabled) return null;
  if (slug === "bible-exposition" || slug === "bible-explosion") return bibleExplosion;
  if (slug === "kingdom-shakers") return kingdomShakers;
  return null;
}

export function courseHref(slug: string) {
  return learningHref(slug) ?? `/courses/${encodeURIComponent(slug)}`;
}
