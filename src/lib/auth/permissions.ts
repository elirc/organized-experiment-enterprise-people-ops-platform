/*
 * This file maps application permissions to allowed roles and performs role checks.
 * Called by: src/lib/api/withApiHandler.ts and services that gate business actions.
 * Calls: src/lib/errors/appError.ts.
 * Junior pitfall: embedding role checks in route handlers instead of one centralized map.
 */

import { forbidden } from "@/lib/errors/appError";
import { Role, Session } from "@/types/domain";

export type Permission =
  | "EMPLOYEE_READ"
  | "EMPLOYEE_WRITE"
  | "ORGUNIT_READ"
  | "ORGUNIT_WRITE"
  | "COMP_CHANGE_CREATE"
  | "COMP_CHANGE_SUBMIT"
  | "COMP_CHANGE_APPROVE"
  | "TASK_READ"
  | "TASK_WRITE"
  | "REPORT_READ"
  | "AUDIT_READ"
  | "ADMIN_CONFIG_READ"
  | "ADMIN_CONFIG_WRITE";

const permissionMatrix: Record<Permission, Role[]> = {
  EMPLOYEE_READ: ["PLATFORM_ADMIN", "HR_MANAGER", "HR_SPECIALIST", "PEOPLE_MANAGER"],
  EMPLOYEE_WRITE: ["PLATFORM_ADMIN", "HR_MANAGER", "HR_SPECIALIST"],
  ORGUNIT_READ: ["PLATFORM_ADMIN", "HR_MANAGER", "HR_SPECIALIST", "PEOPLE_MANAGER"],
  ORGUNIT_WRITE: ["PLATFORM_ADMIN", "HR_MANAGER"],
  COMP_CHANGE_CREATE: ["PLATFORM_ADMIN", "HR_MANAGER", "PEOPLE_MANAGER"],
  COMP_CHANGE_SUBMIT: ["PLATFORM_ADMIN", "HR_MANAGER", "PEOPLE_MANAGER"],
  COMP_CHANGE_APPROVE: ["PLATFORM_ADMIN", "HR_MANAGER"],
  TASK_READ: ["PLATFORM_ADMIN", "HR_MANAGER", "HR_SPECIALIST", "PEOPLE_MANAGER", "EMPLOYEE"],
  TASK_WRITE: ["PLATFORM_ADMIN", "HR_MANAGER", "HR_SPECIALIST", "PEOPLE_MANAGER"],
  REPORT_READ: ["PLATFORM_ADMIN", "HR_MANAGER", "HR_SPECIALIST"],
  AUDIT_READ: ["PLATFORM_ADMIN", "HR_MANAGER", "HR_SPECIALIST"],
  ADMIN_CONFIG_READ: ["PLATFORM_ADMIN", "HR_MANAGER"],
  ADMIN_CONFIG_WRITE: ["PLATFORM_ADMIN"],
};

export const assertPermission = (session: Session, permission: Permission): void => {
  const allowed = permissionMatrix[permission];

  // SENIOR NOTE: If this map drifts from product policy, routes may silently over-authorize.
  if (!allowed.includes(session.role)) {
    throw forbidden(`Role ${session.role} is not allowed to perform ${permission}`);
  }
};

