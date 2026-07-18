/*
 * This file centralizes audit event writes so services keep one call style.
 * Called by: all domain services when state changes.
 * Calls: src/repositories/auditLogRepository.ts.
 * Junior pitfall: emitting audit logs only on success paths and missing rejected or denied actions.
 */

import { auditLogRepository } from "@/repositories/auditLogRepository";
import { Session } from "@/types/domain";

interface AuditInput {
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Record<string, unknown>;
}

export const auditService = {
  async log(session: Session, input: AuditInput): Promise<void> {
    await auditLogRepository.append(
      { tenantId: session.tenantId },
      {
        actorUserId: session.userId,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId,
        metadata: input.metadata ?? {},
      },
    );
  },

  async listRecent(session: Session, limit = 50) {
    return auditLogRepository.listRecent({ tenantId: session.tenantId }, limit);
  },
};

// SENIOR NOTE: Review this boundary carefully; incorrect changes here can cause security, data integrity, or maintainability regressions.

