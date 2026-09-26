import { defineTask } from "nitro/task";
import { flushGoogleSheetsSyncQueue } from "@/lib/google-sheets.server";

export default defineTask({
  meta: {
    name: "google-sheets:sync",
    description: "Retry pending Google Sheets admin-view updates",
  },
  async run() {
    return { result: await flushGoogleSheetsSyncQueue(50) };
  },
});
