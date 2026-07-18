/*
 * This file resolves request sessions from headers against the user repository.
 * Called by: src/lib/api/withApiHandler.ts for every protected request.
 * Calls: src/repositories/userRepository.ts and src/lib/errors/appError.ts.
 * Junior pitfall: trusting tenant/user headers without verifying the user actually belongs to that tenant.
 */

import { unauthorized } from "@/lib/errors/appError";
import { userRepository } from "@/repositories/userRepository";
import { Session } from "@/types/domain";

export const resolveSessionFromRequest = async (request: Request): Promise<Session> => {
  const userId = request.headers.get("x-user-id");
  const tenantId = request.headers.get("x-tenant-id");

  if (!userId || !tenantId) {
    throw unauthorized("Missing x-user-id or x-tenant-id header");
  }

  const user = await userRepository.findById(userId);

  // This prevents a forged tenant header from hopping into another tenant's data.
  if (!user || user.tenantId !== tenantId) {
    throw unauthorized("Invalid user session for tenant");
  }

  return {
    userId: user.id,
    tenantId: user.tenantId,
    role: user.role,
  };
};

// SENIOR NOTE: Review this boundary carefully; incorrect changes here can cause security, data integrity, or maintainability regressions.

