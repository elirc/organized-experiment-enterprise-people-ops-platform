/*
 * This file declares task payload validation schemas.
 * Called by: src/app/api/tasks/route.ts.
 * Calls: zod.
 * Junior pitfall: not constraining status updates, allowing invalid transitions from client input.
 */

import { z } from "zod";

export const createTaskSchema = z.object({
  title: z.string().min(3).max(140),
  description: z.string().min(5).max(1000),
  assigneeUserId: z.string().optional(),
  dueDate: z.string().datetime().optional(),
  entityType: z.string().max(60).optional(),
  entityId: z.string().max(60).optional(),
});

// SENIOR NOTE: Review this boundary carefully; incorrect changes here can cause security, data integrity, or maintainability regressions.

