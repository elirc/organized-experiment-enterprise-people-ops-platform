/*
 * This route handles transition from DRAFT to SUBMITTED in compensation workflow.
 * Called by: compensation detail submit action.
 * Calls: withApiHandler, submit schema, compensation service.
 * Junior pitfall: changing workflow status directly from route without invariant checks.
 */

import { withApiHandler } from "@/lib/api/withApiHandler";
import { submitCompensationChangeSchema } from "@/lib/validation/compensationSchemas";
import { compensationService } from "@/services/compensationService";

export const POST = withApiHandler({
  permission: "COMP_CHANGE_SUBMIT",
  schema: submitCompensationChangeSchema,
  handler: async ({ session, body, params }) =>
    compensationService.submitCompensationChange(session, params.changeId, body.comment),
});

// SENIOR NOTE: Review this boundary carefully; incorrect changes here can cause security, data integrity, or maintainability regressions.

