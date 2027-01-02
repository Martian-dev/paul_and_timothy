import assert from "node:assert/strict";
import {
  formatAssessmentForSheet,
  formatCountryForSheet,
  formatDateForSheet,
  formatEventQuestionnaireForSheet,
} from "../src/lib/google-sheets-humanize.ts";
import { GOOGLE_SHEET_TABS } from "../src/lib/google-sheets-schema.ts";

assert.deepEqual(GOOGLE_SHEET_TABS.eventRegistrations.headers.slice(8, 10), [
  "Questionnaire responses",
  "Registration status",
]);
assert.deepEqual(GOOGLE_SHEET_TABS.assessments.headers.slice(5, 8), [
  "Main result",
  "Scores and ranking",
  "Questionnaire responses",
]);
assert.doesNotMatch(
  Object.values(GOOGLE_SHEET_TABS)
    .flatMap((tab) => tab.headers)
    .join(" "),
  /json|_|slug/i,
);

for (const slug of ["alethia", "aletheia-2027-01"]) {
  assert.equal(
    formatEventQuestionnaireForSheet(slug, {
      participatedInAlethiaTraining: "yes",
      involvedInYouthMinistry: "wants_to",
      churchNameArea: "Grace Church, Chennai",
      youthMinistryQuestions: "How can our youth leaders join?",
    }),
    [
      "Attended Alethia training before: Yes",
      "Involved in youth ministry: Not yet, but wants to",
      "Church name and area: Grace Church, Chennai",
      "Questions about youth ministry: How can our youth leaders join?",
    ].join("\n"),
  );
}

assert.equal(formatEventQuestionnaireForSheet("conference", {}), "No questionnaire required");
assert.equal(formatCountryForSheet("in"), "India");
assert.equal(formatCountryForSheet("uk"), "United Kingdom");
assert.equal(formatDateForSheet("2026-09-26T08:15:00.000Z"), "26 Sept 2026, 1:45 pm IST");

assert.deepEqual(
  formatAssessmentForSheet(
    "ministry_calling",
    { "children-0": 5 },
    {
      rankings: [
        { key: "children", title: "Children", score: 15 },
        { key: "teenagers", title: "Teenagers", score: 10 },
      ],
    },
  ),
  {
    assessmentName: "Ministry Calling",
    mainResult: "Children — 15/15 — Very Strong Calling",
    scoreSummary: "1. Children: 15/15 — Very Strong Calling\n2. Teenagers: 10/15 — Strong Interest",
    responseSummary:
      "Children\n1. I naturally enjoy spending time with children and helping them learn and grow.\n   Answer: Strongly Agree (5/5)",
  },
);

assert.deepEqual(
  formatAssessmentForSheet(
    "apest",
    { 0: 2, q21: "Teacher" },
    {
      scores: { Apostle: 8, Prophet: 4, Evangelist: 3, Shepherd: 5, Teacher: 7 },
      primary: "Apostle",
      secondary: "Teacher",
      q21: "Teacher",
    },
  ),
  {
    assessmentName: "Ministry Role (APEST)",
    mainResult: "Apostle",
    scoreSummary:
      "1. Apostle: 8/10\n2. Teacher: 7/10\n3. Shepherd: 5/10\n4. Prophet: 4/10\n5. Evangelist: 3/10\nSelf-selected role: Teacher",
    responseSummary: [
      "1. You often find yourself starting new initiatives or organisations from scratch.\n   Answer: In every way (2/2)",
      "21. In a group setting, which role do you naturally gravitate toward?\n   Answer: Teacher",
    ].join("\n"),
  },
);

assert.deepEqual(
  formatAssessmentForSheet(
    "spiritual_gifts",
    { 0: 5, 1: 4 },
    {
      scores: { "Part-Time Call": 8, "Full-Time Call": 18, "Tentmakers' Call": 12 },
      primary: "Full-Time Call",
      band: { label: "Strong Indication" },
    },
  ),
  {
    assessmentName: "Type of Calling",
    mainResult: "Full-Time Call — Strong Indication",
    scoreSummary:
      "1. Full-Time Call: 18/20 — Strong Indication\n2. Tentmakers' Call: 12/20 — Possible Indication\n3. Part-Time Call: 8/20 — Limited Indication",
    responseSummary: [
      "1. I desire to use my everyday occupation, family responsibilities, relationships, and available time to serve God.\n   Answer: Very true of me (5/5)",
      "2. I have a strong and persistent conviction that God is calling me to make Christian ministry my primary vocation.\n   Answer: Mostly true of me (4/5)",
    ].join("\n"),
  },
);

console.log("Google Sheets human-readable formatting: PASS");
