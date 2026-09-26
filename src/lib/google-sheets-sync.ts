import { createServerOnlyFn } from "@tanstack/react-start";
import type { GoogleSheetsEntityType } from "@/lib/google-sheets.server";

export const queueGoogleSheetsSync = createServerOnlyFn(
  async (entityType: GoogleSheetsEntityType, entityId: string) => {
    const sheets = await import("@/lib/google-sheets.server");
    return sheets.queueGoogleSheetsSync(entityType, entityId);
  },
);

export const syncGoogleSheetsEntityBestEffort = createServerOnlyFn(
  async (entityType: GoogleSheetsEntityType, entityId: string) => {
    const sheets = await import("@/lib/google-sheets.server");
    return sheets.syncGoogleSheetsEntityBestEffort(entityType, entityId);
  },
);
