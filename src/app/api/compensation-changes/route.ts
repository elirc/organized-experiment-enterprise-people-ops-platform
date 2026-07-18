/*
 * This route handles compensation request listing and draft creation.
 * Called by: compensation planning screens.
 * Calls: withApiHandler, compensation schema, compensation service.
 * Junior pitfall: skipping approval assignment validation before persisting compensation requests.
 */

import { withApiHandler } from "@/lib/api/withApiHandler";
import { createCompensationChangeSchema } from "@/lib/validation/compensationSchemas";
import { compensationService } from "@/services/compensationService";

export const GET = withApiHandler({
  permission: "COMP_CHANGE_CREATE",
  handler: async ({ session }) => compensationService.listCompensationChanges(session),
});

export const POST = withApiHandler({
  permission: "COMP_CHANGE_CREATE",
  schema: createCompensationChangeSchema,
  handler: async ({ session, body }) => compensationService.createCompensationDraft(session, body),
});

// SENIOR NOTE: Review this boundary carefully; incorrect changes here can cause security, data integrity, or maintainability regressions.

