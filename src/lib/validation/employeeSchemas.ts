/*
 * This file declares employee payload schemas used at API boundaries.
 * Called by: src/app/api/employees/route.ts and src/app/api/employees/[employeeId]/route.ts.
 * Calls: zod.
 * Junior pitfall: reusing one schema for create and update, forcing clients to send immutable fields.
 */

import { z } from "zod";

export const createEmployeeSchema = z.object({
  employeeNumber: z.string().min(2).max(32),
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
  workEmail: z.string().email(),
  jobTitle: z.string().min(2).max(120),
  orgUnitId: z.string().min(1),
  managerId: z.string().optional(),
  hiredAt: z.string().datetime(),
});

export const updateEmployeeSchema = z
  .object({
    jobTitle: z.string().min(2).max(120).optional(),
    managerId: z.string().optional(),
    orgUnitId: z.string().min(1).optional(),
    status: z.enum(["ACTIVE", "LEAVE", "TERMINATED"]).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field must be provided",
  });

// SENIOR NOTE: Review this boundary carefully; incorrect changes here can cause security, data integrity, or maintainability regressions.

