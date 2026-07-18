/*
 * This test verifies invalid workflow transitions are rejected.
 * Called by: vitest runner.
 * Calls: compensationService.submitCompensationChange.
 * Junior pitfall: accepting out-of-order transitions and corrupting approval workflow state.
 */

import { beforeEach, describe, expect, it } from "vitest";

import { resetStore, store } from "@/lib/db/mockStore";
import { compensationService } from "@/services/compensationService";

describe("state transition guards", () => {
  beforeEach(() => {
    resetStore();
  });

  it("rejects submit when compensation change is not in DRAFT status", async () => {
    // Why this matters: allows us to catch status machine regressions before finance-impacting bugs ship.
    store.compensationChanges[0].status = "APPROVED";

    const session = {
      userId: "u_mgr_acme",
      tenantId: "tenant_acme",
      role: "PEOPLE_MANAGER" as const,
    };

    await expect(
      compensationService.submitCompensationChange(session, "cc_acme_1", "Submitting again"),
    ).rejects.toThrow("Only DRAFT changes can be submitted");
  });
});

// SENIOR NOTE: Review this boundary carefully; incorrect changes here can cause security, data integrity, or maintainability regressions.

