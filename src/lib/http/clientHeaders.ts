/*
 * This file defines shared API headers used by local demo hooks.
 * Called by: frontend React Query hooks.
 * Calls: N/A.
 * Junior pitfall: hardcoding auth details in each hook and creating inconsistent behavior.
 */

export const demoHeaders = {
  "x-user-id": "u_hr_acme",
  "x-tenant-id": "tenant_acme",
};

// SENIOR NOTE: Review this boundary carefully; incorrect changes here can cause security, data integrity, or maintainability regressions.

