export const aletheia = {
  slug: "aletheia-2027-01",
  dates: "January 21–27, 2027",
  schedule: "7–9 PM IST · Zoom",
  fee: "₹750",
} as const;

export function hasAletheiaQuestionnaire(slug: unknown) {
  // November registrations retain their original event code and answers.
  return slug === "alethia" || slug === aletheia.slug;
}
