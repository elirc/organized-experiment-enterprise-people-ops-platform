/*
 * This route handles task listing and creation.
 * Called by: workflow and operations task boards.
 * Calls: withApiHandler, task schema, task service.
 * Junior pitfall: forgetting task visibility differs by role.
 */

import { withApiHandler } from "@/lib/api/withApiHandler";
import { createTaskSchema } from "@/lib/validation/taskSchemas";
import { taskService } from "@/services/taskService";

export const GET = withApiHandler({
  permission: "TASK_READ",
  handler: async ({ session }) => taskService.listTasks(session),
});

export const POST = withApiHandler({
  permission: "TASK_WRITE",
  schema: createTaskSchema,
  handler: async ({ session, body }) => taskService.createTask(session, body),
});

// SENIOR NOTE: Review this boundary carefully; incorrect changes here can cause security, data integrity, or maintainability regressions.

