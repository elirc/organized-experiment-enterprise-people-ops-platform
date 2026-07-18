/*
 * This route handles employee listing and creation.
 * Called by: client-side hooks and external REST callers.
 * Calls: withApiHandler, employee schemas, employee service.
 * Junior pitfall: putting business rules directly in this route instead of the service.
 */

import { withApiHandler } from "@/lib/api/withApiHandler";
import { createEmployeeSchema } from "@/lib/validation/employeeSchemas";
import { employeeService } from "@/services/employeeService";

export const GET = withApiHandler({
  permission: "EMPLOYEE_READ",
  handler: async ({ session }) => employeeService.listEmployees(session),
});

export const POST = withApiHandler({
  permission: "EMPLOYEE_WRITE",
  schema: createEmployeeSchema,
  handler: async ({ session, body }) => employeeService.createEmployee(session, body),
});

// SENIOR NOTE: Review this boundary carefully; incorrect changes here can cause security, data integrity, or maintainability regressions.

