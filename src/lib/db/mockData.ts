/*
 * This file seeds deterministic in-memory data for local learning mode.
 * Called by: src/lib/db/mockStore.ts and repository unit tests.
 * Calls: src/types/domain.ts for all entity types.
 * Junior pitfall: mutating shared objects directly in tests and accidentally coupling tests together.
 */

import {
  AdminSetting,
  ApprovalRequest,
  AuditLog,
  CompensationChange,
  Employee,
  NotificationJob,
  OrgUnit,
  Task,
  Tenant,
  User,
} from "@/types/domain";

const now = "2026-04-09T15:00:00.000Z";

export const mockTenants: Tenant[] = [
  { id: "tenant_acme", name: "Acme Corp", slug: "acme", createdAt: now },
  { id: "tenant_globex", name: "Globex Inc", slug: "globex", createdAt: now },
];

export const mockUsers: User[] = [
  {
    id: "u_admin_acme",
    tenantId: "tenant_acme",
    email: "admin@acme.com",
    displayName: "Alex Admin",
    role: "PLATFORM_ADMIN",
    createdAt: now,
  },
  {
    id: "u_hr_acme",
    tenantId: "tenant_acme",
    email: "hr@acme.com",
    displayName: "Harper HR",
    role: "HR_MANAGER",
    createdAt: now,
  },
  {
    id: "u_mgr_acme",
    tenantId: "tenant_acme",
    email: "manager@acme.com",
    displayName: "Morgan Manager",
    role: "PEOPLE_MANAGER",
    createdAt: now,
  },
  {
    id: "u_emp_acme",
    tenantId: "tenant_acme",
    email: "employee@acme.com",
    displayName: "Ellis Employee",
    role: "EMPLOYEE",
    employeeId: "emp_acme_2",
    createdAt: now,
  },
  {
    id: "u_hr_globex",
    tenantId: "tenant_globex",
    email: "hr@globex.com",
    displayName: "Gina Globex",
    role: "HR_MANAGER",
    createdAt: now,
  },
];

export const mockOrgUnits: OrgUnit[] = [
  {
    id: "ou_acme_exec",
    tenantId: "tenant_acme",
    name: "Executive",
    code: "EXEC",
    createdAt: now,
    updatedAt: now,
  },
  {
    id: "ou_acme_eng",
    tenantId: "tenant_acme",
    name: "Engineering",
    code: "ENG",
    parentId: "ou_acme_exec",
    createdAt: now,
    updatedAt: now,
  },
  {
    id: "ou_globex_fin",
    tenantId: "tenant_globex",
    name: "Finance",
    code: "FIN",
    createdAt: now,
    updatedAt: now,
  },
];

export const mockEmployees: Employee[] = [
  {
    id: "emp_acme_1",
    tenantId: "tenant_acme",
    employeeNumber: "A-100",
    firstName: "Morgan",
    lastName: "Manager",
    workEmail: "manager@acme.com",
    jobTitle: "Engineering Manager",
    status: "ACTIVE",
    orgUnitId: "ou_acme_eng",
    hiredAt: "2020-01-01T00:00:00.000Z",
    createdByUserId: "u_hr_acme",
    updatedAt: now,
  },
  {
    id: "emp_acme_2",
    tenantId: "tenant_acme",
    employeeNumber: "A-101",
    firstName: "Ellis",
    lastName: "Employee",
    workEmail: "employee@acme.com",
    jobTitle: "Software Engineer",
    status: "ACTIVE",
    managerId: "emp_acme_1",
    orgUnitId: "ou_acme_eng",
    hiredAt: "2022-06-01T00:00:00.000Z",
    createdByUserId: "u_hr_acme",
    updatedAt: now,
  },
  {
    id: "emp_globex_1",
    tenantId: "tenant_globex",
    employeeNumber: "G-200",
    firstName: "Glen",
    lastName: "Globex",
    workEmail: "glen@globex.com",
    jobTitle: "Finance Lead",
    status: "ACTIVE",
    orgUnitId: "ou_globex_fin",
    hiredAt: "2021-09-10T00:00:00.000Z",
    createdByUserId: "u_hr_globex",
    updatedAt: now,
  },
];

export const mockCompensationChanges: CompensationChange[] = [
  {
    id: "cc_acme_1",
    tenantId: "tenant_acme",
    employeeId: "emp_acme_2",
    proposedByUserId: "u_mgr_acme",
    type: "SALARY_ADJUSTMENT",
    amountCents: 1200000,
    currency: "USD",
    reason: "Performance cycle Q2",
    effectiveDate: "2026-05-01T00:00:00.000Z",
    status: "DRAFT",
    createdAt: now,
    updatedAt: now,
  },
];

export const mockApprovals: ApprovalRequest[] = [];

export const mockTasks: Task[] = [
  {
    id: "task_acme_1",
    tenantId: "tenant_acme",
    title: "Finalize Q2 calibration",
    description: "Collect manager calibration notes before compensation cycle.",
    status: "OPEN",
    ownerUserId: "u_hr_acme",
    assigneeUserId: "u_mgr_acme",
    dueDate: "2026-04-15T00:00:00.000Z",
    createdAt: now,
    updatedAt: now,
  },
];

export const mockAuditLogs: AuditLog[] = [];

export const mockAdminSettings: AdminSetting[] = [
  {
    id: "adm_acme_1",
    tenantId: "tenant_acme",
    key: "COMP_CHANGE_APPROVER_ROLE",
    valueJson: { requiredRole: "HR_MANAGER" },
    updatedByUserId: "u_admin_acme",
    updatedAt: now,
  },
];

export const mockNotificationJobs: NotificationJob[] = [];

// SENIOR NOTE: Review this boundary carefully; incorrect changes here can cause security, data integrity, or maintainability regressions.

