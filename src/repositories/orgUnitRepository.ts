/*
 * This file handles org hierarchy persistence and tenant-scoped uniqueness checks.
 * Called by: src/services/orgUnitService.ts and reporting services.
 * Calls: src/lib/db/mockStore.ts and src/lib/utils/id.ts.
 * Junior pitfall: allowing parent links to point to org units from another tenant.
 */

import { store } from "@/lib/db/mockStore";
import { newId } from "@/lib/utils/id";
import { OrgUnit, TenantScope } from "@/types/domain";

interface CreateOrgUnitInput {
  name: string;
  code: string;
  parentId?: string;
}

export const orgUnitRepository = {
  async list(scope: TenantScope): Promise<OrgUnit[]> {
    // Tenant scoping decision: hierarchy reads always stay within one tenant graph.
    return store.orgUnits.filter((org) => org.tenantId === scope.tenantId);
  },

  async findById(scope: TenantScope, orgUnitId: string): Promise<OrgUnit | undefined> {
    // Tenant scoping decision: avoid cross-tenant parent/child joins by scoping at lookup.
    return store.orgUnits.find((org) => org.id === orgUnitId && org.tenantId === scope.tenantId);
  },

  async findByCode(scope: TenantScope, code: string): Promise<OrgUnit | undefined> {
    // Tenant scoping decision: code uniqueness is tenant-local, not platform-global.
    return store.orgUnits.find((org) => org.code === code && org.tenantId === scope.tenantId);
  },

  async create(scope: TenantScope, input: CreateOrgUnitInput): Promise<OrgUnit> {
    const now = new Date().toISOString();
    const created: OrgUnit = {
      id: newId("ou"),
      tenantId: scope.tenantId,
      name: input.name,
      code: input.code,
      parentId: input.parentId,
      createdAt: now,
      updatedAt: now,
    };

    store.orgUnits.push(created);
    return created;
  },
};

// SENIOR NOTE: Review this boundary carefully; incorrect changes here can cause security, data integrity, or maintainability regressions.

