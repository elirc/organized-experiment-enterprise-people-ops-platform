/*
 * This file persists compensation change records and status transitions.
 * Called by: src/services/compensationService.ts and src/services/approvalService.ts.
 * Calls: src/lib/db/mockStore.ts and src/lib/utils/id.ts.
 * Junior pitfall: updating status by id without tenant scope checks.
 */

import { store } from "@/lib/db/mockStore";
import { newId } from "@/lib/utils/id";
import { CompensationChange, CompensationChangeStatus, TenantScope } from "@/types/domain";

interface CreateCompensationInput {
  employeeId: string;
  proposedByUserId: string;
  type: CompensationChange["type"];
  amountCents: number;
  currency: string;
  reason: string;
  effectiveDate: string;
}

export const compensationRepository = {
  async list(scope: TenantScope): Promise<CompensationChange[]> {
    // Tenant scoping decision: compensation data is sensitive and strictly isolated by tenant.
    return store.compensationChanges.filter((item) => item.tenantId === scope.tenantId);
  },

  async findById(scope: TenantScope, id: string): Promise<CompensationChange | undefined> {
    // Tenant scoping decision: prevents direct-id reads across tenants.
    return store.compensationChanges.find((item) => item.id === id && item.tenantId === scope.tenantId);
  },

  async create(scope: TenantScope, input: CreateCompensationInput): Promise<CompensationChange> {
    const now = new Date().toISOString();
    const created: CompensationChange = {
      id: newId("cc"),
      tenantId: scope.tenantId,
      employeeId: input.employeeId,
      proposedByUserId: input.proposedByUserId,
      type: input.type,
      amountCents: input.amountCents,
      currency: input.currency,
      reason: input.reason,
      effectiveDate: input.effectiveDate,
      status: "DRAFT",
      createdAt: now,
      updatedAt: now,
    };

    store.compensationChanges.push(created);
    return created;
  },

  async updateStatus(
    scope: TenantScope,
    id: string,
    status: CompensationChangeStatus,
    fields: Partial<CompensationChange> = {},
  ): Promise<CompensationChange | undefined> {
    // Tenant scoping decision: status transitions must not touch compensation records outside tenant boundary.
    const idx = store.compensationChanges.findIndex(
      (item) => item.id === id && item.tenantId === scope.tenantId,
    );

    if (idx === -1) {
      return undefined;
    }

    const current = store.compensationChanges[idx];
    const updated: CompensationChange = {
      ...current,
      ...fields,
      status,
      updatedAt: new Date().toISOString(),
    };

    store.compensationChanges[idx] = updated;
    return updated;
  },
};

// SENIOR NOTE: Review this boundary carefully; incorrect changes here can cause security, data integrity, or maintainability regressions.

