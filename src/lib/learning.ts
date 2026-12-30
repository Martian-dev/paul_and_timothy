// Enable only after the /learn reverse proxy and the public course are ready.
export const learningEnabled = import.meta.env.VITE_LMS_ENABLED === "true";
export const myCourses = "/learn/dashboard";
export const bibleExplosion = "/learn/courses/bible-explosion";

export function arrivedFromLearning() {
  return (
    typeof document !== "undefined" && document.referrer.startsWith(location.origin + "/learn/")
  );
}

export function courseHref(slug: string) {
  if (learningEnabled && (slug === "bible-exposition" || slug === "bible-explosion")) {
    return bibleExplosion;
  }
  return `/courses/${encodeURIComponent(slug)}`;
}
