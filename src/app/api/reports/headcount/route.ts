/*
 * This route serves headcount reporting for operations dashboards.
 * Called by: frontend dashboard/reporting views.
 * Calls: withApiHandler and reporting service.
 * Junior pitfall: aggregating at route level and bypassing service-level constraints.
 */

import { withApiHandler } from "@/lib/api/withApiHandler";
import { reportingService } from "@/services/reportingService";

export const GET = withApiHandler({
  permission: "REPORT_READ",
  handler: async ({ session }) => reportingService.headcountByOrgUnit(session),
});

// SENIOR NOTE: Review this boundary carefully; incorrect changes here can cause security, data integrity, or maintainability regressions.

