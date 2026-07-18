/*
 * This test verifies that unauthorized roles are rejected at the API boundary.
 * Called by: vitest runner.
 * Calls: employees GET route handler.
 * Junior pitfall: asserting only error message but not status code behavior.
 */

import { beforeEach, describe, expect, it } from "vitest";

import { GET as getEmployeesRoute } from "@/app/api/employees/route";
import { resetStore } from "@/lib/db/mockStore";

describe("auth permission enforcement", () => {
  beforeEach(() => {
    resetStore();
  });

  it("rejects EMPLOYEE role when calling protected employee list endpoint", async () => {
    // Why this matters: role regressions leak broad people data to unauthorized users.
    const request = new Request("http://localhost/api/employees", {
      method: "GET",
      headers: {
        "x-user-id": "u_emp_acme",
        "x-tenant-id": "tenant_acme",
      },
    });

    const response = await getEmployeesRoute(request);
    const payload = (await response.json()) as { ok: false; error: { code: string } };

    expect(response.status).toBe(403);
    expect(payload.error.code).toBe("FORBIDDEN");
  });
});

// SENIOR NOTE: Review this boundary carefully; incorrect changes here can cause security, data integrity, or maintainability regressions.

