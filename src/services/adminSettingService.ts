/*
 * This file owns admin setting reads and writes.
 * Called by: src/app/api/admin/settings/[key]/route.ts.
 * Calls: admin setting repository and audit service.
 * Junior pitfall: treating tenant config as global config and ignoring tenant scope.
 */

import { notFound } from "@/lib/errors/appError";
import { adminSettingRepository } from "@/repositories/adminSettingRepository";
import { Session } from "@/types/domain";

import { auditService } from "./auditService";

export const adminSettingService = {
  async getByKey(session: Session, key: string) {
    const setting = await adminSettingRepository.findByKey({ tenantId: session.tenantId }, key);
    if (!setting) {
      throw notFound("Admin setting not found");
    }

    return setting;
  },

  async updateByKey(session: Session, key: string, valueJson: Record<string, unknown>) {
    const updated = await adminSettingRepository.upsert(
      { tenantId: session.tenantId },
      key,
      valueJson,
      session.userId,
    );

    await auditService.log(session, {
      action: "ADMIN_SETTING_UPDATED",
      entityType: "AdminSetting",
      entityId: updated.id,
      metadata: { key },
    });

    return updated;
  },
};

// SENIOR NOTE: Config mutations need optimistic concurrency when many admins edit the same key.
