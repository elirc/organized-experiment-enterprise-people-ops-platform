/*
 * This file reads users from the repository boundary.
 * Called by: src/lib/auth/session.ts and service composition.
 * Calls: src/lib/db/mockStore.ts.
 * Junior pitfall: skipping tenant checks when resolving users for auth decisions.
 */

import { store } from "@/lib/db/mockStore";
import { Role, User } from "@/types/domain";

export const userRepository = {
  async findById(userId: string): Promise<User | undefined> {
    return store.users.find((user) => user.id === userId);
  },

  async findByTenantAndRole(tenantId: string, role: Role): Promise<User[]> {
    // Tenant scoping is mandatory: role search must not inspect users from other tenants.
    return store.users.filter((user) => user.tenantId === tenantId && user.role === role);
  },
};

// SENIOR NOTE: Review this boundary carefully; incorrect changes here can cause security, data integrity, or maintainability regressions.

