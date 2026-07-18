/*
 * This file owns org unit hierarchy rules and uniqueness checks.
 * Called by: src/app/api/org-units/route.ts.
 * Calls: orgUnit repository and audit service.
 * Junior pitfall: allowing parentId links to non-existing units and creating broken trees.
 */

import { badRequest, conflict } from "@/lib/errors/appError";
import { orgUnitRepository } from "@/repositories/orgUnitRepository";
import { Session } from "@/types/domain";

import { auditService } from "./auditService";

interface CreateOrgUnitInput {
  name: string;
  code: string;
  parentId?: string;
}

export const orgUnitService = {
  async listOrgUnits(session: Session) {
    return orgUnitRepository.list({ tenantId: session.tenantId });
  },

  async createOrgUnit(session: Session, input: CreateOrgUnitInput) {
    const scope = { tenantId: session.tenantId };

    const existingCode = await orgUnitRepository.findByCode(scope, input.code);
    if (existingCode) {
      throw conflict("Org unit code already exists in this tenant");
    }

    if (input.parentId) {
      const parent = await orgUnitRepository.findById(scope, input.parentId);
      if (!parent) {
        throw badRequest("Parent org unit does not exist in this tenant");
      }
    }

    const created = await orgUnitRepository.create(scope, input);

    await auditService.log(session, {
      action: "ORG_UNIT_CREATED",
      entityType: "OrgUnit",
      entityId: created.id,
      metadata: { code: created.code, parentId: created.parentId },
    });

    return created;
  },
};

// SENIOR NOTE: Review this boundary carefully; incorrect changes here can cause security, data integrity, or maintainability regressions.

