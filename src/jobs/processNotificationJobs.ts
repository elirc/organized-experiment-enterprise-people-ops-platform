/*
 * This file is a lightweight background worker entry point for queued jobs.
 * Called by: npm scripts/cron execution in a real deployment.
 * Calls: src/services/notificationService.ts.
 * Junior pitfall: running infinite loops in-process with web handlers instead of isolated worker process.
 */

import { notificationService } from "@/services/notificationService";

export const processNotificationJobs = async (): Promise<void> => {
  // Process a small batch for deterministic local runs.
  for (let i = 0; i < 20; i += 1) {
    const result = await notificationService.processNextJob();
    if (!result.processed) {
      break;
    }
  }
};

// SENIOR NOTE: Review this boundary carefully; incorrect changes here can cause security, data integrity, or maintainability regressions.

