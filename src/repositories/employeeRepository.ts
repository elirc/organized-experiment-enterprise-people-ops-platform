/*
 * This file persists employee reads/writes with explicit tenant scoping.
 * Called by: src/services/employeeService.ts and src/services/reportingService.ts.
 * Calls: src/lib/db/mockStore.ts and src/lib/utils/id.ts.
 * Junior pitfall: forgetting tenantId in list queries and leaking records across organizations.
 */

import { store } from "@/lib/db/mockStore";
import { newId } from "@/lib/utils/id";
import { Employee, TenantScope } from "@/types/domain";

interface CreateEmployeeInput {
  employeeNumber: string;
  firstName: string;
  lastName: string;
  workEmail: string;
  jobTitle: string;
  status: Employee["status"];
  managerId?: string;
  orgUnitId: string;
  hiredAt: string;
  createdByUserId: string;
}

interface UpdateEmployeeInput {
  jobTitle?: string;
  managerId?: string;
  orgUnitId?: string;
  status?: Employee["status"];
}

export const employeeRepository = {
  async list(scope: TenantScope): Promise<Employee[]> {
    // Tenant scoping decision: all employee listings are restricted at the data boundary.
    return store.employees.filter((employee) => employee.tenantId === scope.tenantId);
  },

  async findById(scope: TenantScope, employeeId: string): Promise<Employee | undefined> {
    // Tenant scoping decision: id lookup must include tenantId to prevent ID-guessing leaks.
    return store.employees.find(
      (employee) => employee.id === employeeId && employee.tenantId === scope.tenantId,
    );
  },

  async findByEmail(scope: TenantScope, workEmail: string): Promise<Employee | undefined> {
    // Tenant scoping decision: uniqueness checks must happen within tenant boundaries.
    return store.employees.find(
      (employee) => employee.tenantId === scope.tenantId && employee.workEmail === workEmail,
    );
  },

  async create(scope: TenantScope, input: CreateEmployeeInput): Promise<Employee> {
    const created: Employee = {
      id: newId("emp"),
      tenantId: scope.tenantId,
      employeeNumber: input.employeeNumber,
      firstName: input.firstName,
      lastName: input.lastName,
      workEmail: input.workEmail,
      jobTitle: input.jobTitle,
      status: input.status,
      managerId: input.managerId,
      orgUnitId: input.orgUnitId,
      hiredAt: input.hiredAt,
      createdByUserId: input.createdByUserId,
      updatedAt: new Date().toISOString(),
    };

    store.employees.push(created);
    return created;
  },

  async update(scope: TenantScope, employeeId: string, input: UpdateEmployeeInput): Promise<Employee | undefined> {
    // Tenant scoping decision: employee updates must include tenant filter to block cross-tenant ID access.
    const idx = store.employees.findIndex(
      (employee) => employee.id === employeeId && employee.tenantId === scope.tenantId,
    );

    if (idx === -1) {
      return undefined;
    }

    const current = store.employees[idx];
    const next: Employee = {
      ...current,
      ...input,
      updatedAt: new Date().toISOString(),
      terminatedAt:
        input.status === "TERMINATED"
          ? current.terminatedAt ?? new Date().toISOString()
          : current.terminatedAt,
    };

    store.employees[idx] = next;
    return next;
  },
};

// SENIOR NOTE: Review this boundary carefully; incorrect changes here can cause security, data integrity, or maintainability regressions.

