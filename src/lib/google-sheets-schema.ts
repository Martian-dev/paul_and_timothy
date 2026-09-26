export const GOOGLE_SHEET_TABS = {
  contactEnquiries: {
    title: "Contact Enquiries",
    managedColumnCount: 10,
    headers: [
      "submission_id",
      "submitted_at",
      "first_name",
      "last_name",
      "mobile",
      "email",
      "country",
      "city",
      "enquiry_type",
      "message",
      "status",
      "assigned_to",
      "admin_notes",
    ],
  },
  partnerships: {
    title: "Partnerships",
    managedColumnCount: 10,
    headers: [
      "submission_id",
      "submitted_at",
      "full_name",
      "email",
      "whatsapp",
      "interest",
      "message",
      "wants_to_give",
      "intended_amount_inr",
      "payment_status",
      "status",
      "assigned_to",
      "admin_notes",
    ],
  },
  contributions: {
    title: "Contributions",
    managedColumnCount: 13,
    headers: [
      "contribution_id",
      "partnership_submission_id",
      "paid_at",
      "full_name",
      "email",
      "phone",
      "amount_inr",
      "currency",
      "payment_status",
      "razorpay_order_id",
      "razorpay_payment_id",
      "receipt_number",
      "refund_status",
      "admin_notes",
    ],
  },
  eventRegistrations: {
    title: "Event Registrations",
    managedColumnCount: 14,
    headers: [
      "registration_id",
      "created_at",
      "updated_at",
      "event_slug",
      "event_title",
      "full_name",
      "email",
      "phone",
      "questionnaire_answers",
      "registration_status",
      "amount_inr",
      "currency",
      "payment_status",
      "receipt_number",
      "admin_notes",
    ],
  },
  assessments: {
    title: "Assessments",
    managedColumnCount: 8,
    headers: [
      "assessment_result_id",
      "submitted_at",
      "assessment_type",
      "full_name",
      "email",
      "result_summary",
      "answers_json",
      "result_json",
      "admin_notes",
    ],
  },
  feedback: {
    title: "Feedback",
    managedColumnCount: 9,
    headers: [
      "submission_id",
      "submitted_at",
      "feedback_type",
      "related_item",
      "full_name",
      "email",
      "rating",
      "feedback",
      "permission_to_contact",
      "status",
      "assigned_to",
      "admin_notes",
    ],
  },
} as const;

export type GoogleSheetTabKey = keyof typeof GOOGLE_SHEET_TABS;

export function createSheetAppendValues(
  tabKey: GoogleSheetTabKey,
  managedValues: Array<string | number | boolean>,
  initialStaffValues: Array<string | number | boolean> = [],
) {
  const schema = GOOGLE_SHEET_TABS[tabKey];
  if (managedValues.length !== schema.managedColumnCount) {
    throw new Error(`GOOGLE_SHEETS_MANAGED_COLUMN_MISMATCH_${tabKey}`);
  }
  const emptyStaffCells = schema.headers.length - managedValues.length - initialStaffValues.length;
  if (emptyStaffCells < 0) {
    throw new Error(`GOOGLE_SHEETS_STAFF_COLUMN_MISMATCH_${tabKey}`);
  }
  return [...managedValues, ...initialStaffValues, ...Array(emptyStaffCells).fill("")];
}
