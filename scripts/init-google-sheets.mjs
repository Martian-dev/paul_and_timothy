import { createGoogleSheetsApiClient } from "../src/lib/google-sheets-client.ts";
import { GOOGLE_SHEET_TABS } from "../src/lib/google-sheets-schema.ts";

try {
  process.loadEnvFile(".env.local");
} catch {
  // Production environments provide variables without a local env file.
}

const spreadsheetId = process.env.GOOGLE_SHEETS_SPREADSHEET_ID;
const serviceAccountEmail = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
const privateKey = process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY?.replace(/\\n/g, "\n");

if (!spreadsheetId || !serviceAccountEmail || !privateKey) {
  throw new Error(
    "Missing GOOGLE_SHEETS_SPREADSHEET_ID, GOOGLE_SERVICE_ACCOUNT_EMAIL, or GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY",
  );
}

const tabs = Object.values(GOOGLE_SHEET_TABS);

const googleSheetsApiClient = createGoogleSheetsApiClient({
  clientEmail: serviceAccountEmail,
  privateKey,
});
const googleRequest = googleSheetsApiClient.request;
const spreadsheet = await googleRequest(
  `spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=sheets.properties(sheetId,title)`,
);
const existingTabs = new Map(
  (spreadsheet.sheets ?? []).map(({ properties }) => [properties.title, properties.sheetId]),
);
const missingTabs = tabs.filter(({ title }) => !existingTabs.has(title));

if (missingTabs.length > 0) {
  const creation = await googleRequest(
    `spreadsheets/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
    {
      method: "POST",
      body: JSON.stringify({
        requests: missingTabs.map(({ title, headers }) => ({
          addSheet: {
            properties: {
              title,
              gridProperties: {
                rowCount: 1000,
                columnCount: Math.max(headers.length, 20),
                frozenRowCount: 1,
              },
            },
          },
        })),
      }),
    },
  );

  creation.replies.forEach((reply, index) => {
    existingTabs.set(missingTabs[index].title, reply.addSheet.properties.sheetId);
  });
}

const headerWrites = [];
for (const tab of tabs) {
  const range = encodeURIComponent(`'${tab.title.replace(/'/g, "''")}'!A1:ZZ1`);
  const values = await googleRequest(
    `spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${range}`,
  );
  const existingHeaders = values.values?.[0] ?? [];
  const expectedHeaders = [...tab.headers];
  const headersMatch =
    existingHeaders.length === expectedHeaders.length &&
    existingHeaders.every((value, index) => String(value) === expectedHeaders[index]);
  if (!headersMatch) {
    headerWrites.push({ range: `'${tab.title.replace(/'/g, "''")}'!A1`, values: [tab.headers] });
  }
}

if (headerWrites.length > 0) {
  await googleRequest(`spreadsheets/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`, {
    method: "POST",
    body: JSON.stringify({ valueInputOption: "RAW", data: headerWrites }),
  });
}

await googleRequest(`spreadsheets/${encodeURIComponent(spreadsheetId)}:batchUpdate`, {
  method: "POST",
  body: JSON.stringify({
    requests: tabs.flatMap((tab) => {
      const sheetId = existingTabs.get(tab.title);
      return [
        {
          updateSheetProperties: {
            properties: { sheetId, gridProperties: { frozenRowCount: 1 } },
            fields: "gridProperties.frozenRowCount",
          },
        },
        {
          repeatCell: {
            range: {
              sheetId,
              startRowIndex: 0,
              endRowIndex: 1,
              startColumnIndex: 0,
              endColumnIndex: tab.headers.length,
            },
            cell: {
              userEnteredFormat: {
                backgroundColor: { red: 0.0588, green: 0.4627, blue: 0.4314 },
                textFormat: { foregroundColor: { red: 1, green: 1, blue: 1 }, bold: true },
                verticalAlignment: "MIDDLE",
                wrapStrategy: "WRAP",
              },
            },
            fields: "userEnteredFormat(backgroundColor,textFormat,verticalAlignment,wrapStrategy)",
          },
        },
        {
          updateDimensionProperties: {
            range: { sheetId, dimension: "ROWS", startIndex: 0, endIndex: 1 },
            properties: { pixelSize: 34 },
            fields: "pixelSize",
          },
        },
        ...tab.hiddenColumnIndexes.map((columnIndex) => ({
          updateDimensionProperties: {
            range: {
              sheetId,
              dimension: "COLUMNS",
              startIndex: columnIndex,
              endIndex: columnIndex + 1,
            },
            properties: { hiddenByUser: true },
            fields: "hiddenByUser",
          },
        })),
        ...tab.wrappedColumnIndexes.flatMap((columnIndex) => [
          {
            repeatCell: {
              range: {
                sheetId,
                startRowIndex: 1,
                startColumnIndex: columnIndex,
                endColumnIndex: columnIndex + 1,
              },
              cell: {
                userEnteredFormat: {
                  verticalAlignment: "TOP",
                  wrapStrategy: "WRAP",
                },
              },
              fields: "userEnteredFormat(verticalAlignment,wrapStrategy)",
            },
          },
          {
            updateDimensionProperties: {
              range: {
                sheetId,
                dimension: "COLUMNS",
                startIndex: columnIndex,
                endIndex: columnIndex + 1,
              },
              properties: { pixelSize: 420 },
              fields: "pixelSize",
            },
          },
        ]),
      ];
    }),
  }),
});

console.log(
  JSON.stringify(
    {
      spreadsheetId,
      createdTabs: missingTabs.map(({ title }) => title),
      initializedHeaders: headerWrites.map(({ range }) => range.replace(/!A1$/, "")),
      preservedTabs: [...existingTabs.keys()].filter(
        (title) => !missingTabs.some((tab) => tab.title === title),
      ),
    },
    null,
    2,
  ),
);
