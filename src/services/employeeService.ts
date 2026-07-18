/*
 * This file owns employee business rules and orchestrates employee repository calls.
 * Called by: src/app/api/employees/route.ts and src/app/api/employees/[employeeId]/route.ts.
 * Calls: employee/orgUnit repositories and audit service.
 * Junior pitfall: trusting route-level validation alone and skipping existence checks for manager/org references.
 */

import { badRequest, conflict, notFound } from "@/lib/errors/appError";
import { employeeRepository } from "@/repositories/employeeRepository";
import { orgUnitRepository } from "@/repositories/orgUnitRepository";
import { Session } from "@/types/domain";

import { auditService } from "./auditService";

interface CreateEmployeeInput {
  employeeNumber: string;
  firstName: string;
  lastName: string;
  workEmail: string;
  jobTitle: string;
  orgUnitId: string;
  managerId?: string;
  hiredAt: string;
}

interface UpdateEmployeeInput {
  jobTitle?: string;
  managerId?: string;
  orgUnitId?: string;
  status?: "ACTIVE" | "LEAVE" | "TERMINATED";
}

export const employeeService = {
  async listEmployees(session: Session) {
    return employeeRepository.list({ tenantId: session.tenantId });
  },

  async createEmployee(session: Session, input: CreateEmployeeInput) {
    const scope = { tenantId: session.tenantId };

    const existingEmail = await employeeRepository.findByEmail(scope, input.workEmail);
    if (existingEmail) {
      throw conflict("Employee work email already exists in this tenant");
    }

    const orgUnit = await orgUnitRepository.findById(scope, input.orgUnitId);
    if (!orgUnit) {
      throw badRequest("Org unit does not exist in this tenant");
    }

    if (input.managerId) {
      const manager = await employeeRepository.findById(scope, input.managerId);
      if (!manager) {
        throw badRequest("Manager does not exist in this tenant");
      }
    }

    const created = await employeeRepository.create(scope, {
      ...input,
      status: "ACTIVE",
      createdByUserId: session.userId,
    });

    await auditService.log(session, {
      action: "EMPLOYEE_CREATED",
      entityType: "Employee",
      entityId: created.id,
      metadata: { workEmail: created.workEmail },
    });

    return created;
  },

  async updateEmployee(session: Session, employeeId: string, input: UpdateEmployeeInput) {
    const scope = { tenantId: session.tenantId };

    if (input.orgUnitId) {
      const org = await orgUnitRepository.findById(scope, input.orgUnitId);
      if (!org) {
        throw badRequest("New org unit does not exist in this tenant");
      }
    }

    if (input.managerId) {
      const manager = await employeeRepository.findById(scope, input.managerId);
      if (!manager) {
        throw badRequest("New manager does not exist in this tenant");
      }
    }

    // SENIOR NOTE: status transitions should eventually be isolated into a finite state machine.
    const updated = await employeeRepository.update(scope, employeeId, input);
    if (!updated) {
      throw notFound("Employee not found");
    }

    await auditService.log(session, {
      action: "EMPLOYEE_UPDATED",
      entityType: "Employee",
      entityId: updated.id,
      metadata: { changedFields: Object.keys(input) },
    });

    return updated;
  },
};
