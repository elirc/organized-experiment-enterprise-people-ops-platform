/*
 * This file owns task creation and role-sensitive task visibility.
 * Called by: src/app/api/tasks/route.ts.
 * Calls: task repository and audit service.
 * Junior pitfall: giving EMPLOYEE role visibility into all tenant tasks.
 */

import { taskRepository } from "@/repositories/taskRepository";
import { Session } from "@/types/domain";

import { auditService } from "./auditService";

interface CreateTaskInput {
  title: string;
  description: string;
  assigneeUserId?: string;
  dueDate?: string;
  entityType?: string;
  entityId?: string;
}

export const taskService = {
  async listTasks(session: Session) {
    const tasks = await taskRepository.list({ tenantId: session.tenantId });

    if (session.role === "EMPLOYEE") {
      // EMPLOYEE can only see tasks they own or are assigned.
      return tasks.filter(
        (task) => task.ownerUserId === session.userId || task.assigneeUserId === session.userId,
      );
    }

    return tasks;
  },

  async createTask(session: Session, input: CreateTaskInput) {
    const task = await taskRepository.create(
      { tenantId: session.tenantId },
      {
        ...input,
        ownerUserId: session.userId,
      },
    );

    await auditService.log(session, {
      action: "TASK_CREATED",
      entityType: "Task",
      entityId: task.id,
      metadata: { assigneeUserId: task.assigneeUserId ?? null },
    });

    return task;
  },
};

// SENIOR NOTE: Review this boundary carefully; incorrect changes here can cause security, data integrity, or maintainability regressions.

