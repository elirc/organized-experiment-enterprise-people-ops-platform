/*
 * This route handles employee updates.
 * Called by: client-side employee detail/edit flows.
 * Calls: withApiHandler, update schema, employee service.
 * Junior pitfall: trusting route params without validating tenant ownership in service/repository.
 */

import { withApiHandler } from "@/lib/api/withApiHandler";
import { updateEmployeeSchema } from "@/lib/validation/employeeSchemas";
import { employeeService } from "@/services/employeeService";

export const PATCH = withApiHandler({
  permission: "EMPLOYEE_WRITE",
  schema: updateEmployeeSchema,
  handler: async ({ session, body, params }) => employeeService.updateEmployee(session, params.employeeId, body),
});

// SENIOR NOTE: Review this boundary carefully; incorrect changes here can cause security, data integrity, or maintainability regressions.

