/*
 * This file handles task storage with tenant-bound reads and writes.
 * Called by: src/services/taskService.ts.
 * Calls: src/lib/db/mockStore.ts and src/lib/utils/id.ts.
 * Junior pitfall: forgetting that employees can only see tasks assigned to themselves.
 */

import { store } from "@/lib/db/mockStore";
import { newId } from "@/lib/utils/id";
import { Task, TenantScope } from "@/types/domain";

interface CreateTaskInput {
  title: string;
  description: string;
  ownerUserId: string;
  assigneeUserId?: string;
  dueDate?: string;
  entityType?: string;
  entityId?: string;
}

export const taskRepository = {
  async list(scope: TenantScope): Promise<Task[]> {
    // Tenant scoping decision: task lists are bounded at repository to prevent accidental UI leaks.
    return store.tasks.filter((task) => task.tenantId === scope.tenantId);
  },

  async create(scope: TenantScope, input: CreateTaskInput): Promise<Task> {
    const now = new Date().toISOString();
    const task: Task = {
      id: newId("task"),
      tenantId: scope.tenantId,
      title: input.title,
      description: input.description,
      status: "OPEN",
      ownerUserId: input.ownerUserId,
      assigneeUserId: input.assigneeUserId,
      dueDate: input.dueDate,
      entityType: input.entityType,
      entityId: input.entityId,
      createdAt: now,
      updatedAt: now,
    };

    store.tasks.push(task);
    return task;
  },
};

// SENIOR NOTE: Review this boundary carefully; incorrect changes here can cause security, data integrity, or maintainability regressions.

