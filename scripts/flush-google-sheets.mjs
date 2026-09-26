try {
  process.loadEnvFile(".env.local");
} catch {
  // Production environments provide variables without a local env file.
}

const {
  flushGoogleSheetsSyncQueue,
  getGoogleSheetsSyncQueueSummary,
  prepareGoogleSheetsManualFlush,
} = await import("../src/lib/google-sheets.server.ts");

const batchSize = 50;
const maximumBatches = 100;
let processed = 0;

const retried = await prepareGoogleSheetsManualFlush();
console.log(JSON.stringify({ retried }));

for (let batch = 1; batch <= maximumBatches; batch += 1) {
  const result = await flushGoogleSheetsSyncQueue(batchSize);
  processed += result.processed;
  console.log(JSON.stringify({ batch, ...result, totalProcessed: processed }));

  if (result.failed > 0) {
    throw new Error(`GOOGLE_SHEETS_SYNC_FAILED_${result.failed}_ROWS`);
  }
  if (result.processed === 0 || batch === maximumBatches) {
    const remainingByStatus = await getGoogleSheetsSyncQueueSummary();
    const remaining = Object.values(remainingByStatus).reduce((total, count) => total + count, 0);
    if (remaining > 0) {
      const reason = batch === maximumBatches ? "BATCH_LIMIT_REACHED" : "INCOMPLETE";
      throw new Error(
        `GOOGLE_SHEETS_SYNC_${reason}_${remaining}_ROWS: ${JSON.stringify(remainingByStatus)}`,
      );
    }
    console.log(`Google Sheets sync complete: ${processed} row(s) processed.`);
    break;
  }
}
