import { hasAletheiaQuestionnaire } from "../data/aletheia.ts";
import {
  APEST_FINAL_QUESTION,
  APEST_MAX_SCORE,
  APEST_QUESTIONS,
  APEST_SCALE,
  MINISTRY_CALLING_MAX_SCORE,
  MINISTRY_CALLING_SCALE,
  MINISTRY_CALLING_SECTIONS,
  ministryCallingBandFor,
  TYPE_OF_CALL_MAX_SCORE,
  TYPE_OF_CALL_QUESTIONS,
  TYPE_OF_CALL_SCALE,
  typeOfCallBandFor,
} from "../data/assessment-questionnaires.ts";

const COUNTRY_NAMES: Record<string, string> = {
  in: "India",
  uk: "United Kingdom",
  us: "United States",
  ng: "Nigeria",
  ke: "Kenya",
  other: "Other",
};

const INDIA_DATE_TIME = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

export function formatCountryForSheet(value: unknown) {
  if (typeof value !== "string" || !value) return "";
  return COUNTRY_NAMES[value.toLowerCase()] ?? value;
}

export function formatDateForSheet(value: unknown) {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(date.getTime()) ? String(value) : `${INDIA_DATE_TIME.format(date)} IST`;
}

function readableChoice(value: unknown) {
  if (value === "yes") return "Yes";
  if (value === "no") return "No";
  if (value === "wants_to") return "Not yet, but wants to";
  return "Not provided";
}

function readableText(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : "Not provided";
}

export function formatEventQuestionnaireForSheet(eventSlug: unknown, value: unknown) {
  if (!hasAletheiaQuestionnaire(eventSlug)) return "No questionnaire required";
  const answers = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  return [
    `Attended Alethia training before: ${readableChoice(answers.participatedInAlethiaTraining)}`,
    `Involved in youth ministry: ${readableChoice(answers.involvedInYouthMinistry)}`,
    `Church name and area: ${readableText(answers.churchNameArea)}`,
    `Questions about youth ministry: ${readableText(answers.youthMinistryQuestions)}`,
  ].join("\n");
}

type AssessmentSheetFormat = {
  assessmentName: string;
  mainResult: string;
  scoreSummary: string;
  responseSummary: string;
};

function asRecord(value: unknown) {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function answerLabel(scale: readonly { value: number; label: string }[], value: unknown) {
  return scale.find((option) => option.value === Number(value))?.label ?? "Not answered";
}

function maximumScaleValue(scale: readonly { value: number }[]) {
  return Math.max(...scale.map((option) => option.value));
}

export function formatAssessmentForSheet(
  assessmentType: string,
  answersValue: unknown,
  resultValue: unknown,
): AssessmentSheetFormat {
  if (assessmentType === "apest") {
    const answers = asRecord(answersValue);
    const result = asRecord(resultValue);
    const scores = Object.entries(asRecord(result.scores))
      .filter((entry): entry is [string, number] => typeof entry[1] === "number")
      .sort((left, right) => right[1] - left[1]);
    const primary = typeof result.primary === "string" ? result.primary : "Not available";
    const finalChoice =
      typeof result.q21 === "string"
        ? result.q21
        : typeof answers.q21 === "string"
          ? answers.q21
          : "Not provided";
    const responseLines = APEST_QUESTIONS.flatMap((question, index) => {
      const value = answers[String(index)];
      if (value === undefined) return [];
      return [
        `${index + 1}. ${question}\n   Answer: ${answerLabel(APEST_SCALE, value)} (${String(value)}/${maximumScaleValue(APEST_SCALE)})`,
      ];
    });
    if (finalChoice !== "Not provided") {
      responseLines.push(`21. ${APEST_FINAL_QUESTION}\n   Answer: ${finalChoice}`);
    }

    return {
      assessmentName: "Ministry Role (APEST)",
      mainResult: primary,
      scoreSummary: `${scores.map(([name, score], index) => `${index + 1}. ${name}: ${score}/${APEST_MAX_SCORE}`).join("\n") || "Not available"}\nSelf-selected role: ${finalChoice}`,
      responseSummary: responseLines.join("\n") || "No responses recorded",
    };
  }

  if (assessmentType === "spiritual_gifts") {
    const answers = asRecord(answersValue);
    const result = asRecord(resultValue);
    const scores = Object.entries(asRecord(result.scores))
      .filter((entry): entry is [string, number] => typeof entry[1] === "number")
      .sort((left, right) => right[1] - left[1]);
    const primary = typeof result.primary === "string" ? result.primary : "Not available";
    const band = asRecord(result.band);
    const bandLabel = typeof band.label === "string" ? band.label : "Result available";
    const responseLines = TYPE_OF_CALL_QUESTIONS.flatMap((question, index) => {
      const value = answers[String(index)];
      if (value === undefined) return [];
      return [
        `${index + 1}. ${question}\n   Answer: ${answerLabel(TYPE_OF_CALL_SCALE, value)} (${String(value)}/${maximumScaleValue(TYPE_OF_CALL_SCALE)})`,
      ];
    });

    return {
      assessmentName: "Type of Calling",
      mainResult: `${primary} — ${bandLabel}`,
      scoreSummary:
        scores
          .map(
            ([name, score], index) =>
              `${index + 1}. ${name}: ${score}/${TYPE_OF_CALL_MAX_SCORE} — ${typeOfCallBandFor(score).label}`,
          )
          .join("\n") || "Not available",
      responseSummary: responseLines.join("\n") || "No responses recorded",
    };
  }

  if (assessmentType !== "ministry_calling") {
    throw new Error(`UNSUPPORTED_ASSESSMENT_TYPE_${assessmentType}`);
  }

  const answers = asRecord(answersValue);
  const result = asRecord(resultValue);
  const rankings = Array.isArray(result.rankings)
    ? result.rankings.filter((item): item is { title: string; score: number } =>
        Boolean(
          item &&
          typeof item === "object" &&
          typeof (item as Record<string, unknown>).title === "string" &&
          typeof (item as Record<string, unknown>).score === "number",
        ),
      )
    : [];
  const responseGroups = MINISTRY_CALLING_SECTIONS.map((section) => {
    const responseLines = section.questions.flatMap((question, index) => {
      const value = answers[`${section.key}-${index}`];
      if (value === undefined) return [];
      return [
        `${index + 1}. ${question}\n   Answer: ${answerLabel(MINISTRY_CALLING_SCALE, value)} (${String(value)}/${maximumScaleValue(MINISTRY_CALLING_SCALE)})`,
      ];
    });
    return responseLines.length ? `${section.title}\n${responseLines.join("\n")}` : "";
  }).filter(Boolean);

  const rankingLabel = (index: number) => {
    const ranking = rankings[index];
    return ranking
      ? `${ranking.title} — ${ranking.score}/${MINISTRY_CALLING_MAX_SCORE} — ${ministryCallingBandFor(ranking.score).label}`
      : "Not available";
  };

  return {
    assessmentName: "Ministry Calling",
    mainResult: rankingLabel(0),
    scoreSummary:
      rankings
        .map(
          (ranking, index) =>
            `${index + 1}. ${ranking.title}: ${ranking.score}/${MINISTRY_CALLING_MAX_SCORE} — ${ministryCallingBandFor(ranking.score).label}`,
        )
        .join("\n") || "Not available",
    responseSummary: responseGroups.join("\n\n") || "No responses recorded",
  };
}
