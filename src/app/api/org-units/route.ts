/*
 * This route handles org unit listing and creation.
 * Called by: operations and admin client screens.
 * Calls: withApiHandler, org unit schema, org unit service.
 * Junior pitfall: allowing parent/child integrity rules to live in frontend-only logic.
 */

import { withApiHandler } from "@/lib/api/withApiHandler";
import { createOrgUnitSchema } from "@/lib/validation/orgUnitSchemas";
import { orgUnitService } from "@/services/orgUnitService";

export const GET = withApiHandler({
  permission: "ORGUNIT_READ",
  handler: async ({ session }) => orgUnitService.listOrgUnits(session),
});

export const POST = withApiHandler({
  permission: "ORGUNIT_WRITE",
  schema: createOrgUnitSchema,
  handler: async ({ session, body }) => orgUnitService.createOrgUnit(session, body),
});

// SENIOR NOTE: Review this boundary carefully; incorrect changes here can cause security, data integrity, or maintainability regressions.

