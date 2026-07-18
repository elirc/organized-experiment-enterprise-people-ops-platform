/*
 * This file stores immutable audit events.
 * Called by: service layer files whenever domain-changing actions occur.
 * Calls: src/lib/db/mockStore.ts and src/lib/utils/id.ts.
 * Junior pitfall: overwriting audit logs instead of append-only event writes.
 */

import { store } from "@/lib/db/mockStore";
import { newId } from "@/lib/utils/id";
import { AuditLog, TenantScope } from "@/types/domain";

interface AppendAuditInput {
  actorUserId?: string;
  action: string;
  entityType: string;
  entityId: string;
  metadata: Record<string, unknown>;
}

export const auditLogRepository = {
  async append(scope: TenantScope, input: AppendAuditInput): Promise<AuditLog> {
    const event: AuditLog = {
      id: newId("audit"),
      tenantId: scope.tenantId,
      actorUserId: input.actorUserId,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      metadata: input.metadata,
      createdAt: new Date().toISOString(),
    };

    store.auditLogs.push(event);
    return event;
  },

  async listByEntity(scope: TenantScope, entityType: string, entityId: string): Promise<AuditLog[]> {
    // Tenant scoping decision: audit feeds should never cross tenant boundary.
    return store.auditLogs.filter(
      (item) =>
        item.tenantId === scope.tenantId && item.entityType === entityType && item.entityId === entityId,
    );
  },

  async listRecent(scope: TenantScope, limit = 50): Promise<AuditLog[]> {
    // Tenant scoping decision: global audit feed still respects tenant boundary.
    return store.auditLogs
      .filter((item) => item.tenantId === scope.tenantId)
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
      .slice(0, limit);
  },
};

// SENIOR NOTE: Review this boundary carefully; incorrect changes here can cause security, data integrity, or maintainability regressions.

