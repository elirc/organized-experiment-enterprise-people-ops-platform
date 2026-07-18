/*
 * This file persists approval requests tied to workflow entities.
 * Called by: src/services/compensationService.ts and src/services/approvalService.ts.
 * Calls: src/lib/db/mockStore.ts and src/lib/utils/id.ts.
 * Junior pitfall: not scoping by assignedApproverId + tenant and exposing another approver's queue.
 */

import { store } from "@/lib/db/mockStore";
import { newId } from "@/lib/utils/id";
import { ApprovalRequest, ApprovalStatus, TenantScope } from "@/types/domain";

interface CreateApprovalInput {
  entityType: "COMPENSATION_CHANGE";
  entityId: string;
  requestedByUserId: string;
  assignedApproverId: string;
}

export const approvalRepository = {
  async create(scope: TenantScope, input: CreateApprovalInput): Promise<ApprovalRequest> {
    const created: ApprovalRequest = {
      id: newId("apr"),
      tenantId: scope.tenantId,
      entityType: input.entityType,
      entityId: input.entityId,
      requestedByUserId: input.requestedByUserId,
      assignedApproverId: input.assignedApproverId,
      status: "PENDING",
      createdAt: new Date().toISOString(),
    };

    store.approvals.push(created);
    return created;
  },

  async findById(scope: TenantScope, approvalId: string): Promise<ApprovalRequest | undefined> {
    // Tenant scoping decision: approval decisions must remain isolated per tenant legal boundary.
    return store.approvals.find((item) => item.id === approvalId && item.tenantId === scope.tenantId);
  },

  async listForApprover(scope: TenantScope, approverUserId: string): Promise<ApprovalRequest[]> {
    // Tenant scoping decision: queue filtering enforces both tenant and approver ownership.
    return store.approvals.filter(
      (item) => item.tenantId === scope.tenantId && item.assignedApproverId === approverUserId,
    );
  },

  async findByEntity(
    scope: TenantScope,
    entityType: ApprovalRequest["entityType"],
    entityId: string,
  ): Promise<ApprovalRequest | undefined> {
    // Tenant scoping decision: workflow entity lookup must stay tenant-bound to avoid cross-tenant linking.
    return store.approvals.find(
      (item) =>
        item.tenantId === scope.tenantId &&
        item.entityType === entityType &&
        item.entityId === entityId,
    );
  },

  async updateDecision(
    scope: TenantScope,
    approvalId: string,
    status: Extract<ApprovalStatus, "APPROVED" | "REJECTED">,
    decisionNotes: string,
  ): Promise<ApprovalRequest | undefined> {
    // Tenant scoping decision: approval decisions must be constrained to the active tenant.
    const idx = store.approvals.findIndex(
      (item) => item.id === approvalId && item.tenantId === scope.tenantId,
    );

    if (idx === -1) {
      return undefined;
    }

    const current = store.approvals[idx];
    const updated: ApprovalRequest = {
      ...current,
      status,
      decisionNotes,
      decidedAt: new Date().toISOString(),
    };

    store.approvals[idx] = updated;
    return updated;
  },
};


// SENIOR NOTE: Review this boundary carefully; incorrect changes here can cause security, data integrity, or maintainability regressions.

