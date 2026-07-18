/*
 * This file loads tenant-specific admin settings.
 * Called by: src/services/compensationService.ts for approver policy lookup.
 * Calls: src/lib/db/mockStore.ts.
 * Junior pitfall: treating setting keys as global and forgetting tenant config overrides.
 */

import { store } from "@/lib/db/mockStore";
import { newId } from "@/lib/utils/id";
import { AdminSetting, TenantScope } from "@/types/domain";

export const adminSettingRepository = {
  async findByKey(scope: TenantScope, key: string): Promise<AdminSetting | undefined> {
    // Tenant scoping decision: settings define policy and must remain isolated by tenant.
    return store.adminSettings.find((setting) => setting.tenantId === scope.tenantId && setting.key === key);
  },

  async upsert(
    scope: TenantScope,
    key: string,
    valueJson: Record<string, unknown>,
    updatedByUserId: string,
  ): Promise<AdminSetting> {
    // Tenant scoping decision: update path must target only settings owned by the caller's tenant.
    const idx = store.adminSettings.findIndex(
      (setting) => setting.tenantId === scope.tenantId && setting.key === key,
    );

    if (idx === -1) {
      const created: AdminSetting = {
        id: newId("adm"),
        tenantId: scope.tenantId,
        key,
        valueJson,
        updatedByUserId,
        updatedAt: new Date().toISOString(),
      };
      store.adminSettings.push(created);
      return created;
    }

    const existing = store.adminSettings[idx];
    const updated: AdminSetting = {
      ...existing,
      valueJson,
      updatedByUserId,
      updatedAt: new Date().toISOString(),
    };
    store.adminSettings[idx] = updated;
    return updated;
  },
};

// SENIOR NOTE: Review this boundary carefully; incorrect changes here can cause security, data integrity, or maintainability regressions.

