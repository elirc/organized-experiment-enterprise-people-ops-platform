/*
 * This route handles approval decisions for compensation requests.
 * Called by: approver queue UI.
 * Calls: withApiHandler, decision schema, approval service.
 * Junior pitfall: letting any HR user decide approvals not assigned to them.
 */

import { withApiHandler } from "@/lib/api/withApiHandler";
import { decideApprovalSchema } from "@/lib/validation/compensationSchemas";
import { approvalService } from "@/services/approvalService";

export const POST = withApiHandler({
  permission: "COMP_CHANGE_APPROVE",
  schema: decideApprovalSchema,
  handler: async ({ session, body, params }) =>
    approvalService.decideCompensationApproval(session, params.approvalId, body.decision, body.notes),
});

// SENIOR NOTE: Review this boundary carefully; incorrect changes here can cause security, data integrity, or maintainability regressions.

