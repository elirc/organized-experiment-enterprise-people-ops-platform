/*
 * This file provides a mutable in-memory store used by repository implementations in learning mode.
 * Called by: all repository files under src/repositories.
 * Calls: src/lib/db/mockData.ts for initial snapshots.
 * Junior pitfall: exposing direct array references and causing callers to mutate storage without guardrails.
 */

import {
  mockAdminSettings,
  mockApprovals,
  mockAuditLogs,
  mockCompensationChanges,
  mockEmployees,
  mockNotificationJobs,
  mockOrgUnits,
  mockTasks,
  mockTenants,
  mockUsers,
} from "@/lib/db/mockData";

export interface MockStore {
  tenants: typeof mockTenants;
  users: typeof mockUsers;
  orgUnits: typeof mockOrgUnits;
  employees: typeof mockEmployees;
  compensationChanges: typeof mockCompensationChanges;
  approvals: typeof mockApprovals;
  tasks: typeof mockTasks;
  auditLogs: typeof mockAuditLogs;
  adminSettings: typeof mockAdminSettings;
  notificationJobs: typeof mockNotificationJobs;
}

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

const createStore = (): MockStore => ({
  tenants: clone(mockTenants),
  users: clone(mockUsers),
  orgUnits: clone(mockOrgUnits),
  employees: clone(mockEmployees),
  compensationChanges: clone(mockCompensationChanges),
  approvals: clone(mockApprovals),
  tasks: clone(mockTasks),
  auditLogs: clone(mockAuditLogs),
  adminSettings: clone(mockAdminSettings),
  notificationJobs: clone(mockNotificationJobs),
});

export const store = createStore();

export const resetStore = (): void => {
  const next = createStore();
  store.tenants = next.tenants;
  store.users = next.users;
  store.orgUnits = next.orgUnits;
  store.employees = next.employees;
  store.compensationChanges = next.compensationChanges;
  store.approvals = next.approvals;
  store.tasks = next.tasks;
  store.auditLogs = next.auditLogs;
  store.adminSettings = next.adminSettings;
  store.notificationJobs = next.notificationJobs;
};

// SENIOR NOTE: Review this boundary carefully; incorrect changes here can cause security, data integrity, or maintainability regressions.

