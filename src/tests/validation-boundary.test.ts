/*
 * This test verifies schema-level payload rejection at the validation boundary.
 * Called by: vitest runner.
 * Calls: createEmployeeSchema parser.
 * Junior pitfall: testing service errors but never testing boundary validation itself.
 */

import { describe, expect, it } from "vitest";

import { createEmployeeSchema } from "@/lib/validation/employeeSchemas";

describe("validation boundary", () => {
  it("rejects invalid employee payload shape", () => {
    // Why this matters: malformed requests should fail fast before business logic runs.
    const result = createEmployeeSchema.safeParse({
      employeeNumber: "A-999",
      firstName: "Jamie",
      lastName: "Invalid",
      workEmail: "not-an-email",
      jobTitle: "Engineer",
      orgUnitId: "ou_acme_eng",
      hiredAt: "not-a-date",
    });

    expect(result.success).toBe(false);
  });
});

// SENIOR NOTE: Review this boundary carefully; incorrect changes here can cause security, data integrity, or maintainability regressions.

