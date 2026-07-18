/*
 * This file declares admin setting payload schemas.
 * Called by: src/app/api/admin/settings/[key]/route.ts.
 * Calls: zod.
 * Junior pitfall: accepting arbitrary values without JSON object constraints.
 */

import { z } from "zod";

export const updateAdminSettingSchema = z.object({
  valueJson: z.record(z.unknown()),
});

// SENIOR NOTE: Keep setting value shape constrained per key in a real typed settings registry.
