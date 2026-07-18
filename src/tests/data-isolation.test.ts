/*
 * This test verifies tenant-level data isolation at repository boundary.
 * Called by: vitest runner.
 * Calls: employeeRepository.list.
 * Junior pitfall: asserting frontend filtering instead of enforcing isolation where queries are executed.
 */

import { beforeEach, describe, expect, it } from "vitest";

import { resetStore } from "@/lib/db/mockStore";
import { employeeRepository } from "@/repositories/employeeRepository";

describe("data isolation", () => {
  beforeEach(() => {
    resetStore();
  });

  it("does not return another tenant's employees", async () => {
    // Why this matters: cross-tenant leaks are top-severity incidents in B2B SaaS.
    const acmeEmployees = await employeeRepository.list({ tenantId: "tenant_acme" });

    expect(acmeEmployees.length).toBeGreaterThan(0);
    expect(acmeEmployees.every((employee) => employee.tenantId === "tenant_acme")).toBe(true);
    expect(acmeEmployees.some((employee) => employee.id === "emp_globex_1")).toBe(false);
  });
});

// SENIOR NOTE: Review this boundary carefully; incorrect changes here can cause security, data integrity, or maintainability regressions.

