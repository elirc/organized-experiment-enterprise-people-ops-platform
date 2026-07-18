/*
 * This file defines shared domain types used by repositories, services, API handlers, and tests.
 * Called by: src/lib/auth/*, src/repositories/*, src/services/*, src/app/api/*, src/tests/*.
 * Calls: N/A.
 * Junior pitfall: allowing mismatched literal strings for statuses and roles instead of constrained unions.
 */

export type Role =
  | "PLATFORM_ADMIN"
  | "HR_MANAGER"
  | "HR_SPECIALIST"
  | "PEOPLE_MANAGER"
  | "EMPLOYEE";

export type EmployeeStatus = "ACTIVE" | "LEAVE" | "TERMINATED";
export type CompensationChangeType =
  | "SALARY_ADJUSTMENT"
  | "BONUS"
  | "EQUITY_GRANT";
export type CompensationChangeStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "APPROVED"
  | "REJECTED"
  | "APPLIED";
export type ApprovalStatus = "PENDING" | "APPROVED" | "REJECTED";
export type TaskStatus = "OPEN" | "IN_PROGRESS" | "DONE" | "CANCELLED";
export type NotificationJobStatus = "QUEUED" | "PROCESSING" | "COMPLETED" | "FAILED";

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  createdAt: string;
}

export interface User {
  id: string;
  tenantId: string;
  email: string;
  displayName: string;
  role: Role;
  employeeId?: string;
  createdAt: string;
}

export interface OrgUnit {
  id: string;
  tenantId: string;
  name: string;
  code: string;
  parentId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Employee {
  id: string;
  tenantId: string;
  employeeNumber: string;
  firstName: string;
  lastName: string;
  workEmail: string;
  jobTitle: string;
  status: EmployeeStatus;
  managerId?: string;
  orgUnitId: string;
  hiredAt: string;
  terminatedAt?: string;
  createdByUserId: string;
  updatedAt: string;
}

export interface CompensationChange {
  id: string;
  tenantId: string;
  employeeId: string;
  proposedByUserId: string;
  type: CompensationChangeType;
  amountCents: number;
  currency: string;
  reason: string;
  effectiveDate: string;
  status: CompensationChangeStatus;
  submittedAt?: string;
  approvedAt?: string;
  rejectedAt?: string;
  appliedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ApprovalRequest {
  id: string;
  tenantId: string;
  entityType: "COMPENSATION_CHANGE";
  entityId: string;
  requestedByUserId: string;
  assignedApproverId: string;
  status: ApprovalStatus;
  decisionNotes?: string;
  decidedAt?: string;
  createdAt: string;
}

export interface Task {
  id: string;
  tenantId: string;
  title: string;
  description: string;
  status: TaskStatus;
  ownerUserId: string;
  assigneeUserId?: string;
  dueDate?: string;
  entityType?: string;
  entityId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLog {
  id: string;
  tenantId: string;
  actorUserId?: string;
  action: string;
  entityType: string;
  entityId: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface AdminSetting {
  id: string;
  tenantId: string;
  key: string;
  valueJson: Record<string, unknown>;
  updatedByUserId: string;
  updatedAt: string;
}

export interface NotificationJob {
  id: string;
  tenantId: string;
  type: "APPROVAL_ASSIGNED" | "COMP_CHANGE_APPLIED";
  payload: Record<string, unknown>;
  status: NotificationJobStatus;
  attempts: number;
  availableAt: string;
  processedAt?: string;
  error?: string;
  createdAt: string;
}

export interface Session {
  userId: string;
  tenantId: string;
  role: Role;
}

export interface TenantScope {
  tenantId: string;
}

// SENIOR NOTE: Review this boundary carefully; incorrect changes here can cause security, data integrity, or maintainability regressions.

