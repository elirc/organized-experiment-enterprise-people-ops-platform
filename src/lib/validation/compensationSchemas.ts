/*
 * This file declares compensation and approval workflow payload schemas.
 * Called by: compensation and approval API routes.
 * Calls: zod.
 * Junior pitfall: validating enum values but forgetting cross-field state constraints in service logic.
 */

import { z } from "zod";

export const createCompensationChangeSchema = z.object({
  employeeId: z.string().min(1),
  type: z.enum(["SALARY_ADJUSTMENT", "BONUS", "EQUITY_GRANT"]),
  amountCents: z.number().int().positive(),
  currency: z.string().length(3),
  reason: z.string().min(8).max(500),
  effectiveDate: z.string().datetime(),
  assignedApproverId: z.string().min(1),
});

export const submitCompensationChangeSchema = z.object({
  comment: z.string().max(300).optional(),
});

export const decideApprovalSchema = z.object({
  decision: z.enum(["APPROVED", "REJECTED"]),
  notes: z.string().min(3).max(300),
});

// SENIOR NOTE: Review this boundary carefully; incorrect changes here can cause security, data integrity, or maintainability regressions.

