/*
 * This file declares org unit validation schemas.
 * Called by: src/app/api/org-units/route.ts.
 * Calls: zod.
 * Junior pitfall: allowing code changes without uniqueness checks in service/repository boundaries.
 */

import { z } from "zod";

export const createOrgUnitSchema = z.object({
  name: z.string().min(2).max(120),
  code: z.string().min(2).max(20),
  parentId: z.string().optional(),
});

// SENIOR NOTE: Review this boundary carefully; incorrect changes here can cause security, data integrity, or maintainability regressions.

