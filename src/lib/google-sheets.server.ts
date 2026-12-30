import "@tanstack/react-start/server-only";

import { getDb } from "../db/client.ts";
import { createGoogleSheetsApiClient } from "./google-sheets-client.ts";
import {
  formatAssessmentForSheet,
  formatCountryForSheet,
  formatDateForSheet,
  formatEventQuestionnaireForSheet,
} from "./google-sheets-humanize.ts";
import {
  createSheetAppendValues,
  GOOGLE_SHEET_TABS,
  type GoogleSheetTabKey,
} from "./google-sheets-schema.ts";
import { safeSheetCell, sheetColumnName } from "./google-sheets-values.ts";

export type GoogleSheetsEntityType =
  | "contact_enquiry"
  | "partnership_submission"
  | "partnership_contribution"
  | "event_registration"
  | "assessment_result"
  | "feedback_submission";

type DatabaseRow = Record<string, unknown>;

type SheetRow = {
  tab: string;
  stableId: string;
  managedValues: Array<string | number | boolean>;
  appendValues: Array<string | number | boolean>;
};

function buildSheetRow(
  tabKey: GoogleSheetTabKey,
  stableId: string,
  managedValues: Array<string | number | boolean>,
  initialStaffValues: Array<string | number | boolean> = [],
): SheetRow {
  return {
    tab: GOOGLE_SHEET_TABS[tabKey].title,
    stableId,
    managedValues,
    appendValues: createSheetAppendValues(tabKey, managedValues, initialStaffValues),
  };
}

let googleSheetsApiClient: ReturnType<typeof createGoogleSheetsApiClient> | undefined;

function requiredGoogleConfig() {
  const spreadsheetId = process.env.GOOGLE_SHEETS_SPREADSHEET_ID;
  const clientEmail = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const privateKey = process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (!spreadsheetId || !clientEmail || !privateKey) {
    throw new Error("GOOGLE_SHEETS_NOT_CONFIGURED");
  }
  return { spreadsheetId, clientEmail, privateKey };
}

async function sheetsRequest<T>(path: string, init: RequestInit = {}) {
  const { spreadsheetId, clientEmail, privateKey } = requiredGoogleConfig();
  googleSheetsApiClient ??= createGoogleSheetsApiClient({ clientEmail, privateKey });
  return googleSheetsApiClient.request<T>(
    `spreadsheets/${encodeURIComponent(spreadsheetId)}${path}`,
    init,
  );
}

function sheetRange(tab: string, range: string) {
  return encodeURIComponent(`'${tab.replace(/'/g, "''")}'!${range}`);
}

function amountInMajorUnits(value: unknown) {
  const amount = Number(value ?? 0);
  return Number.isFinite(amount) ? amount / 100 : 0;
}

function humanizeCode(value: unknown) {
  if (typeof value !== "string" || !value) return "";
  return value.replaceAll("_", " ").replace(/^./, (character) => character.toUpperCase());
}

function yesNo(value: unknown) {
  if (value === true) return "Yes";
  if (value === false) return "No";
  return "";
}

async function loadSheetRow(entityType: GoogleSheetsEntityType, entityId: string) {
  const sql = getDb();

  if (entityType === "contact_enquiry") {
    const rows = (await sql`
      SELECT id, created_at, first_name, last_name, mobile, email, country, city,
             enquiry_type, message, status
      FROM contact_enquiries
      WHERE id = ${entityId}
      LIMIT 1
    `) as unknown as DatabaseRow[];
    const row = rows[0];
    if (!row) return null;
    const managed = [
      row.id,
      formatDateForSheet(row.created_at),
      row.first_name,
      row.last_name,
      row.mobile,
      row.email,
      formatCountryForSheet(row.country),
      row.city,
      humanizeCode(row.enquiry_type),
      row.message,
    ].map(safeSheetCell);
    return buildSheetRow("contactEnquiries", String(row.id), managed, [
      safeSheetCell(humanizeCode(row.status)),
    ]);
  }

  if (entityType === "partnership_submission") {
    const rows = (await sql`
      SELECT id, created_at, full_name, email, phone, interest, message, wants_to_give,
             intended_amount_minor, payment_status, status
      FROM partnership_submissions
      WHERE id = ${entityId}
      LIMIT 1
    `) as unknown as DatabaseRow[];
    const row = rows[0];
    if (!row) return null;
    const managed = [
      row.id,
      formatDateForSheet(row.created_at),
      row.full_name,
      row.email,
      row.phone,
      humanizeCode(row.interest),
      row.message,
      yesNo(row.wants_to_give),
      row.intended_amount_minor ? amountInMajorUnits(row.intended_amount_minor) : "",
      humanizeCode(row.payment_status),
    ].map(safeSheetCell);
    return buildSheetRow("partnerships", String(row.id), managed, [
      safeSheetCell(humanizeCode(row.status)),
    ]);
  }

  if (entityType === "partnership_contribution") {
    const rows = (await sql`
      SELECT attempts.id, attempts.captured_at, attempts.amount_minor, attempts.currency,
             attempts.status, attempts.razorpay_order_id, attempts.razorpay_payment_id,
             attempts.razorpay_refund_id, submissions.id AS submission_id,
             submissions.full_name, submissions.email, submissions.phone,
             submissions.receipt_number
      FROM partnership_payment_attempts AS attempts
      INNER JOIN partnership_submissions AS submissions ON submissions.id = attempts.submission_id
      WHERE attempts.id = ${entityId}
      LIMIT 1
    `) as unknown as DatabaseRow[];
    const row = rows[0];
    if (!row) return null;
    const managed = [
      row.id,
      row.submission_id,
      formatDateForSheet(row.captured_at),
      row.full_name,
      row.email,
      row.phone,
      amountInMajorUnits(row.amount_minor),
      row.currency,
      humanizeCode(row.status),
      row.razorpay_order_id,
      row.razorpay_payment_id,
      row.receipt_number,
      row.razorpay_refund_id ? humanizeCode(row.status) : "",
    ].map(safeSheetCell);
    return buildSheetRow("contributions", String(row.id), managed);
  }

  if (entityType === "event_registration") {
    const rows = (await sql`
      SELECT registrations.id, registrations.created_at, registrations.updated_at,
             registrations.full_name, users.email, registrations.phone,
             registrations.additional_questions, registrations.registration_status,
             registrations.payment_status, registrations.receipt_number,
             events.slug, events.title, events.amount_minor AS event_amount_minor,
             events.currency AS event_currency,
             attempts.amount_minor AS paid_amount_minor, attempts.currency AS paid_currency
      FROM event_registrations AS registrations
      INNER JOIN app_users AS users ON users.id = registrations.user_id
      INNER JOIN events ON events.id = registrations.event_id
      LEFT JOIN LATERAL (
        SELECT amount_minor, currency
        FROM event_payment_attempts
        WHERE registration_id = registrations.id
        ORDER BY created_at DESC
        LIMIT 1
      ) AS attempts ON TRUE
      WHERE registrations.id = ${entityId}
      LIMIT 1
    `) as unknown as DatabaseRow[];
    const row = rows[0];
    if (!row) return null;
    const managed = [
      row.id,
      formatDateForSheet(row.created_at),
      formatDateForSheet(row.updated_at),
      row.slug,
      row.title,
      row.full_name,
      row.email,
      row.phone,
      formatEventQuestionnaireForSheet(row.slug, row.additional_questions),
      humanizeCode(row.registration_status),
      amountInMajorUnits(row.paid_amount_minor ?? row.event_amount_minor),
      row.paid_currency ?? row.event_currency,
      humanizeCode(row.payment_status),
      row.receipt_number,
    ].map(safeSheetCell);
    return buildSheetRow("eventRegistrations", String(row.id), managed);
  }

  if (entityType === "assessment_result") {
    const rows = (await sql`
      SELECT results.id, results.completed_at, results.assessment_type, results.answers,
             results.result, users.first_name, users.last_name, users.email
      FROM assessment_results AS results
      INNER JOIN app_users AS users ON users.id = results.user_id
      WHERE results.id = ${entityId}
      LIMIT 1
    `) as unknown as DatabaseRow[];
    const row = rows[0];
    if (!row) return null;
    const fullName = [row.first_name, row.last_name].filter(Boolean).join(" ");
    const report = formatAssessmentForSheet(String(row.assessment_type), row.answers, row.result);
    const managed = [
      row.id,
      formatDateForSheet(row.completed_at),
      report.assessmentName,
      fullName,
      row.email,
      report.mainResult,
      report.scoreSummary,
      report.responseSummary,
    ].map(safeSheetCell);
    return buildSheetRow("assessments", String(row.id), managed);
  }

  const rows = (await sql`
    SELECT id, created_at, feedback_type, related_item, full_name, email, rating,
           feedback, permission_to_contact, status
    FROM feedback_submissions
    WHERE id = ${entityId}
    LIMIT 1
  `) as unknown as DatabaseRow[];
  const row = rows[0];
  if (!row) return null;
  const managed = [
    row.id,
    formatDateForSheet(row.created_at),
    humanizeCode(row.feedback_type),
    humanizeCode(row.related_item),
    row.full_name,
    row.email,
    row.rating,
    row.feedback,
    yesNo(row.permission_to_contact),
  ].map(safeSheetCell);
  return buildSheetRow("feedback", String(row.id), managed, [
    safeSheetCell(humanizeCode(row.status)),
  ]);
}

async function upsertSheetRow(row: SheetRow) {
  const idColumn = await sheetsRequest<{ values?: unknown[][] }>(
    `/values/${sheetRange(row.tab, "A2:A")}?majorDimension=ROWS&valueRenderOption=UNFORMATTED_VALUE`,
  );
  const existingIndex = idColumn.values?.findIndex(
    (values) => String(values[0] ?? "") === row.stableId,
  );

  if (existingIndex !== undefined && existingIndex >= 0) {
    const sheetRow = existingIndex + 2;
    const lastColumn = sheetColumnName(row.managedValues.length);
    await sheetsRequest(
      `/values/${sheetRange(row.tab, `A${sheetRow}:${lastColumn}${sheetRow}`)}?valueInputOption=RAW`,
      { method: "PUT", body: JSON.stringify({ values: [row.managedValues] }) },
    );
    return;
  }

  await sheetsRequest(
    `/values/${sheetRange(row.tab, "A:ZZ")}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
    { method: "POST", body: JSON.stringify({ values: [row.appendValues] }) },
  );
}

export async function queueGoogleSheetsSync(entityType: GoogleSheetsEntityType, entityId: string) {
  const sql = getDb();
  await sql`
    INSERT INTO google_sheets_sync_queue (entity_type, entity_id)
    VALUES (${entityType}, ${entityId})
    ON CONFLICT (entity_type, entity_id) DO UPDATE SET
      status = 'pending',
      available_at = NOW(),
      last_error = NULL,
      processed_at = NULL,
      updated_at = NOW()
  `;
}

async function claimQueueItem(entityType?: GoogleSheetsEntityType, entityId?: string) {
  const sql = getDb();
  const rows = (await sql`
    UPDATE google_sheets_sync_queue
    SET status = 'processing', attempts = attempts + 1, updated_at = NOW()
    WHERE id = (
      SELECT id
      FROM google_sheets_sync_queue
      WHERE (
          status IN ('pending', 'failed')
          OR (status = 'processing' AND updated_at < NOW() - INTERVAL '10 minutes')
        )
        AND available_at <= NOW()
        AND (${entityType ?? null}::text IS NULL OR entity_type = ${entityType ?? null})
        AND (${entityId ?? null}::uuid IS NULL OR entity_id = ${entityId ?? null})
      ORDER BY created_at ASC
      LIMIT 1
      FOR UPDATE SKIP LOCKED
    )
    RETURNING id, entity_type, entity_id, attempts
  `) as unknown as Array<{
    id: string;
    entity_type: GoogleSheetsEntityType;
    entity_id: string;
    attempts: number;
  }>;
  return rows[0] ?? null;
}

async function processQueueItem(item: {
  id: string;
  entity_type: GoogleSheetsEntityType;
  entity_id: string;
  attempts: number;
}) {
  const sql = getDb();
  try {
    const row = await loadSheetRow(item.entity_type, item.entity_id);
    if (row) await upsertSheetRow(row);
    await sql`
      UPDATE google_sheets_sync_queue
      SET status = 'completed', last_error = NULL, processed_at = NOW(), updated_at = NOW()
      WHERE id = ${item.id}
    `;
    return true;
  } catch (error) {
    const message = error instanceof Error ? error.message : "GOOGLE_SHEETS_SYNC_FAILED";
    const retryMinutes = Math.min(24 * 60, 2 ** Math.min(item.attempts, 10));
    await sql`
      UPDATE google_sheets_sync_queue
      SET status = 'failed', last_error = ${message.slice(0, 500)},
          available_at = NOW() + (${retryMinutes} * INTERVAL '1 minute'), updated_at = NOW()
      WHERE id = ${item.id}
    `;
    return false;
  }
}

export async function syncGoogleSheetsEntityBestEffort(
  entityType: GoogleSheetsEntityType,
  entityId: string,
) {
  await queueGoogleSheetsSync(entityType, entityId);
  const item = await claimQueueItem(entityType, entityId);
  if (!item) return false;
  return processQueueItem(item);
}

export async function flushGoogleSheetsSyncQueue(limit = 25) {
  let processed = 0;
  let failed = 0;
  for (let index = 0; index < limit; index += 1) {
    const item = await claimQueueItem();
    if (!item) break;
    if (await processQueueItem(item)) processed += 1;
    else failed += 1;
  }
  return { processed, failed };
}

export async function prepareGoogleSheetsManualFlush() {
  const sql = getDb();
  const rows = await sql`
    UPDATE google_sheets_sync_queue
    SET status = 'pending', available_at = NOW(), last_error = NULL, updated_at = NOW()
    WHERE status = 'failed'
    RETURNING id
  `;
  return Array.isArray(rows) ? rows.length : rows.rows.length;
}

export async function getGoogleSheetsSyncQueueSummary() {
  const sql = getDb();
  const rows = (await sql`
    SELECT status, COUNT(*)::int AS count
    FROM google_sheets_sync_queue
    WHERE status <> 'completed'
    GROUP BY status
  `) as unknown as Array<{ status: string; count: number }>;
  return Object.fromEntries(rows.map((row) => [row.status, row.count]));
}
