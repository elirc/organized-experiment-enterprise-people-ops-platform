/*
 * This file stores notification jobs for async processing.
 * Called by: compensation and approval services, plus background job runner.
 * Calls: src/lib/db/mockStore.ts and src/lib/utils/id.ts.
 * Junior pitfall: taking queued jobs without atomically marking them processing.
 */

import { store } from "@/lib/db/mockStore";
import { newId } from "@/lib/utils/id";
import { NotificationJob, TenantScope } from "@/types/domain";

interface EnqueueInput {
  type: NotificationJob["type"];
  payload: Record<string, unknown>;
  availableAt?: string;
}

export const notificationJobRepository = {
  async enqueue(scope: TenantScope, input: EnqueueInput): Promise<NotificationJob> {
    const job: NotificationJob = {
      id: newId("job"),
      tenantId: scope.tenantId,
      type: input.type,
      payload: input.payload,
      status: "QUEUED",
      attempts: 0,
      availableAt: input.availableAt ?? new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };

    store.notificationJobs.push(job);
    return job;
  },

  async takeNextQueued(): Promise<NotificationJob | undefined> {
    const now = new Date().toISOString();
    const idx = store.notificationJobs.findIndex(
      (job) => job.status === "QUEUED" && job.availableAt <= now,
    );

    if (idx === -1) {
      return undefined;
    }

    const current = store.notificationJobs[idx];

    // SENIOR NOTE: this mutation emulates a lock; in real DB mode use SELECT ... FOR UPDATE SKIP LOCKED.
    const processing: NotificationJob = {
      ...current,
      status: "PROCESSING",
      attempts: current.attempts + 1,
    };

    store.notificationJobs[idx] = processing;
    return processing;
  },

  async markComplete(scope: TenantScope, jobId: string): Promise<void> {
    // Tenant scoping decision: completion updates are scoped to tenant-owned jobs only.
    const idx = store.notificationJobs.findIndex(
      (job) => job.id === jobId && job.tenantId === scope.tenantId,
    );

    if (idx === -1) {
      return;
    }

    store.notificationJobs[idx] = {
      ...store.notificationJobs[idx],
      status: "COMPLETED",
      processedAt: new Date().toISOString(),
    };
  },

  async markFailed(scope: TenantScope, jobId: string, error: string): Promise<void> {
    // Tenant scoping decision: failure updates must not mutate another tenant's queue record.
    const idx = store.notificationJobs.findIndex(
      (job) => job.id === jobId && job.tenantId === scope.tenantId,
    );

    if (idx === -1) {
      return;
    }

    store.notificationJobs[idx] = {
      ...store.notificationJobs[idx],
      status: "FAILED",
      error,
      processedAt: new Date().toISOString(),
    };
  },
};

