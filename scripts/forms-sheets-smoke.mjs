import assert from "node:assert/strict";
import fs from "node:fs";
import { createSheetAppendValues, GOOGLE_SHEET_TABS } from "../src/lib/google-sheets-schema.ts";
import { safeSheetCell, sheetColumnName } from "../src/lib/google-sheets-values.ts";

assert.equal(
  safeSheetCell('=IMPORTXML("https://evil.example")'),
  '\'=IMPORTXML("https://evil.example")',
);
assert.equal(safeSheetCell("+123"), "'+123");
assert.equal(safeSheetCell("ordinary response"), "ordinary response");
assert.equal(safeSheetCell(750), 750);
assert.equal(sheetColumnName(1), "A");
assert.equal(sheetColumnName(26), "Z");
assert.equal(sheetColumnName(27), "AA");

for (const [tabKey, schema] of Object.entries(GOOGLE_SHEET_TABS)) {
  const managed = Array.from({ length: schema.managedColumnCount }, (_, index) => `value-${index}`);
  const row = createSheetAppendValues(tabKey, managed);
  assert.equal(
    row.length,
    schema.headers.length,
    `${schema.title} row must align with its headers`,
  );
}
assert.throws(
  () => createSheetAppendValues("partnerships", ["too-short"]),
  /GOOGLE_SHEETS_MANAGED_COLUMN_MISMATCH_partnerships/,
);

const migration = fs.readFileSync("src/db/migrations/006_forms_and_google_sheets.sql", "utf8");
for (const table of [
  "contact_enquiries",
  "partnership_submissions",
  "partnership_payment_attempts",
  "feedback_submissions",
  "google_sheets_sync_queue",
]) {
  assert.match(migration, new RegExp(`CREATE TABLE IF NOT EXISTS ${table}`));
}

const contact = fs.readFileSync("src/routes/contact.tsx", "utf8");
assert.match(contact, /submitContactEnquiry/);
assert.doesNotMatch(contact, /alert\(/);

const partner = fs.readFileSync("src/routes/partner.tsx", "utf8");
const partnerForm = fs.readFileSync("src/hooks/use-partner-form.ts", "utf8");
assert.match(partner, /usePartnerForm/);
assert.match(partnerForm, /submitPartnership/);
assert.match(partnerForm, /createPartnerPaymentOrder/);
assert.match(partnerForm, /verifyPartnerPayment/);
assert.match(partner, /Submit & give/);
assert.doesNotMatch(partner, /alert\(/);

const partnerPayments = fs.readFileSync("src/lib/partnership-payments.ts", "utf8");
assert.match(partnerPayments, /queueGoogleSheetsSync\("partnership_contribution", attemptId\)/);
assert.match(
  partnerPayments,
  /syncGoogleSheetsEntityBestEffort\("partnership_contribution", attemptId\)/,
);
assert.match(partnerPayments, /SET payment_status = 'failed'/);

const registration = fs.readFileSync("src/lib/registrations.ts", "utf8");
assert.match(registration, /syncGoogleSheetsEntityBestEffort\("event_registration"/);
assert.match(registration, /processPartnerPaymentEvent/);

const assessment = fs.readFileSync("src/lib/assessment-results.ts", "utf8");
assert.match(assessment, /syncGoogleSheetsEntityBestEffort\("assessment_result"/);

const sheets = fs.readFileSync("src/lib/google-sheets.server.ts", "utf8");
assert.match(sheets, /valueInputOption=RAW/);
assert.match(sheets, /ON CONFLICT \(entity_type, entity_id\) DO UPDATE/);
assert.match(sheets, /FOR UPDATE SKIP LOCKED/);

console.log("forms and Google Sheets smoke: PASS");
