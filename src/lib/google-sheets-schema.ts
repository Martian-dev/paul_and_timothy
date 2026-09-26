function defineSheetTab<const Headers extends readonly string[]>(definition: {
  title: string;
  managedColumnCount: number;
  headers: Headers;
  hiddenHeaders: readonly Headers[number][];
  wrappedHeaders: readonly Headers[number][];
}) {
  const { hiddenHeaders, wrappedHeaders, ...tab } = definition;
  const indexesFor = (selectedHeaders: readonly Headers[number][]) =>
    selectedHeaders.map((header) => definition.headers.indexOf(header));
  return {
    ...tab,
    hiddenColumnIndexes: indexesFor(hiddenHeaders),
    wrappedColumnIndexes: indexesFor(wrappedHeaders),
  };
}

export const GOOGLE_SHEET_TABS = {
  contactEnquiries: defineSheetTab({
    title: "Contact Enquiries",
    managedColumnCount: 10,
    headers: [
      "Record ID",
      "Submitted",
      "First name",
      "Last name",
      "Mobile / WhatsApp",
      "Email",
      "Country",
      "City",
      "Enquiry type",
      "Message",
      "Status",
      "Assigned to",
      "Admin notes",
    ] as const,
    hiddenHeaders: ["Record ID"],
    wrappedHeaders: ["Message", "Admin notes"],
  }),
  partnerships: defineSheetTab({
    title: "Partnerships",
    managedColumnCount: 10,
    headers: [
      "Record ID",
      "Submitted",
      "Full name",
      "Email",
      "Phone / WhatsApp",
      "Partnership interest",
      "Message",
      "Wants to contribute",
      "Intended amount (INR)",
      "Payment status",
      "Follow-up status",
      "Assigned to",
      "Admin notes",
    ] as const,
    hiddenHeaders: ["Record ID"],
    wrappedHeaders: ["Message", "Admin notes"],
  }),
  contributions: defineSheetTab({
    title: "Contributions",
    managedColumnCount: 13,
    headers: [
      "Payment record ID",
      "Partnership record ID",
      "Paid at",
      "Full name",
      "Email",
      "Phone / WhatsApp",
      "Amount",
      "Currency",
      "Payment status",
      "Razorpay order ID",
      "Razorpay payment ID",
      "Receipt number",
      "Refund status",
      "Admin notes",
    ] as const,
    hiddenHeaders: ["Payment record ID", "Partnership record ID"],
    wrappedHeaders: ["Admin notes"],
  }),
  eventRegistrations: defineSheetTab({
    title: "Event Registrations",
    managedColumnCount: 14,
    headers: [
      "Record ID",
      "Submitted",
      "Last updated",
      "Event code",
      "Event",
      "Full name",
      "Email",
      "Phone / WhatsApp",
      "Questionnaire responses",
      "Registration status",
      "Amount",
      "Currency",
      "Payment status",
      "Receipt number",
      "Admin notes",
    ] as const,
    hiddenHeaders: ["Record ID", "Event code"],
    wrappedHeaders: ["Questionnaire responses", "Admin notes"],
  }),
  assessments: defineSheetTab({
    title: "Assessments",
    managedColumnCount: 8,
    headers: [
      "Record ID",
      "Submitted",
      "Assessment",
      "Full name",
      "Email",
      "Main result",
      "Scores and ranking",
      "Questionnaire responses",
      "Admin notes",
    ] as const,
    hiddenHeaders: ["Record ID"],
    wrappedHeaders: ["Scores and ranking", "Questionnaire responses", "Admin notes"],
  }),
  feedback: defineSheetTab({
    title: "Feedback",
    managedColumnCount: 9,
    headers: [
      "Record ID",
      "Submitted",
      "Feedback type",
      "Related item",
      "Full name",
      "Email",
      "Rating",
      "Feedback",
      "May we contact them?",
      "Status",
      "Assigned to",
      "Admin notes",
    ] as const,
    hiddenHeaders: ["Record ID"],
    wrappedHeaders: ["Feedback", "Admin notes"],
  }),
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
