/*
 * This file defines the role constants used by auth and RBAC guards.
 * Called by: src/lib/auth/permissions.ts and session helpers.
 * Calls: src/types/domain.ts.
 * Junior pitfall: duplicating role strings across files and drifting from the canonical list.
 */

import { Role } from "@/types/domain";

export const Roles: Record<Role, Role> = {
  PLATFORM_ADMIN: "PLATFORM_ADMIN",
  HR_MANAGER: "HR_MANAGER",
  HR_SPECIALIST: "HR_SPECIALIST",
  PEOPLE_MANAGER: "PEOPLE_MANAGER",
  EMPLOYEE: "EMPLOYEE",
};

// SENIOR NOTE: Review this boundary carefully; incorrect changes here can cause security, data integrity, or maintainability regressions.

