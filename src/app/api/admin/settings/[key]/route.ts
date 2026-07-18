/*
 * This route handles tenant admin setting read/update operations.
 * Called by: admin console configuration screens.
 * Calls: withApiHandler, admin setting schema, admin setting service.
 * Junior pitfall: letting org-level roles mutate platform-critical settings.
 */

import { withApiHandler } from "@/lib/api/withApiHandler";
import { updateAdminSettingSchema } from "@/lib/validation/adminSettingSchemas";
import { adminSettingService } from "@/services/adminSettingService";

export const GET = withApiHandler({
  permission: "ADMIN_CONFIG_READ",
  handler: async ({ session, params }) => adminSettingService.getByKey(session, params.key),
});

export const PUT = withApiHandler({
  permission: "ADMIN_CONFIG_WRITE",
  schema: updateAdminSettingSchema,
  handler: async ({ session, body, params }) =>
    adminSettingService.updateByKey(session, params.key, body.valueJson),
});

// SENIOR NOTE: Keep configuration write endpoints narrowly scoped and heavily audited.
