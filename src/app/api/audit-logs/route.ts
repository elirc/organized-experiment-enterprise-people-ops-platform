/*
 * This route returns recent audit events for the current tenant.
 * Called by: admin operations audit screens.
 * Calls: withApiHandler and auditService.listRecent.
 * Junior pitfall: exposing unbounded audit feeds and causing performance bottlenecks.
 */

import { withApiHandler } from "@/lib/api/withApiHandler";
import { auditService } from "@/services/auditService";

export const GET = withApiHandler({
  permission: "AUDIT_READ",
  handler: async ({ session, request }) => {
    const limitParam = new URL(request.url).searchParams.get("limit");
    const limit = limitParam ? Number(limitParam) : 50;

    return auditService.listRecent(session, Number.isNaN(limit) ? 50 : limit);
  },
});

// SENIOR NOTE: pagination token strategy is needed for large audit volumes.
