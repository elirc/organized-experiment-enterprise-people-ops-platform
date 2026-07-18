/*
 * This file queues and processes async notification jobs.
 * Called by: compensation/approval services and src/jobs/processNotificationJobs.ts.
 * Calls: notification repository plus audit service.
 * Junior pitfall: swallowing async failures without recording them for operations visibility.
 */

import { notificationJobRepository } from "@/repositories/notificationJobRepository";
import { Session } from "@/types/domain";

import { auditService } from "./auditService";

export const notificationService = {
  async enqueueApprovalAssigned(session: Session, approverUserId: string, approvalId: string): Promise<void> {
    await notificationJobRepository.enqueue(
      { tenantId: session.tenantId },
      {
        type: "APPROVAL_ASSIGNED",
        payload: { approverUserId, approvalId },
      },
    );
  },

  async enqueueCompensationDecision(
    session: Session,
    recipientUserId: string,
    compensationId: string,
    status: "APPROVED" | "REJECTED",
  ): Promise<void> {
    await notificationJobRepository.enqueue(
      { tenantId: session.tenantId },
      {
        type: "COMP_CHANGE_APPLIED",
        payload: { recipientUserId, compensationId, status },
      },
    );
  },

  async processNextJob(): Promise<{ processed: boolean; jobId?: string }> {
    const nextJob = await notificationJobRepository.takeNextQueued();
    if (!nextJob) {
      return { processed: false };
    }

    const scope = { tenantId: nextJob.tenantId };

    try {
      // SENIOR NOTE: replace with provider integration + idempotency key before production.
      await notificationJobRepository.markComplete(scope, nextJob.id);

      await auditService.log(
        { userId: "system", tenantId: nextJob.tenantId, role: "PLATFORM_ADMIN" },
        {
          action: "NOTIFICATION_JOB_COMPLETED",
          entityType: "NotificationJob",
          entityId: nextJob.id,
          metadata: { type: nextJob.type },
        },
      );

      return { processed: true, jobId: nextJob.id };
    } catch (error) {
      await notificationJobRepository.markFailed(scope, nextJob.id, (error as Error).message);

      return { processed: false, jobId: nextJob.id };
    }
  },
};
