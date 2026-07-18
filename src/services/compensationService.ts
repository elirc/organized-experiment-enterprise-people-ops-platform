/*
 * This file owns compensation workflow creation/submission rules.
 * Called by: compensation API route handlers and approval service.
 * Calls: compensation/approval/admin setting repositories, user repo, audit and notification services.
 * Junior pitfall: letting submit run from any status and creating inconsistent workflow records.
 */

import { badRequest, notFound } from "@/lib/errors/appError";
import { adminSettingRepository } from "@/repositories/adminSettingRepository";
import { approvalRepository } from "@/repositories/approvalRepository";
import { compensationRepository } from "@/repositories/compensationRepository";
import { employeeRepository } from "@/repositories/employeeRepository";
import { userRepository } from "@/repositories/userRepository";
import { Session } from "@/types/domain";

import { auditService } from "./auditService";
import { notificationService } from "./notificationService";

interface CreateCompInput {
  employeeId: string;
  type: "SALARY_ADJUSTMENT" | "BONUS" | "EQUITY_GRANT";
  amountCents: number;
  currency: string;
  reason: string;
  effectiveDate: string;
  assignedApproverId: string;
}

export const compensationService = {
  async listCompensationChanges(session: Session) {
    return compensationRepository.list({ tenantId: session.tenantId });
  },

  async createCompensationDraft(session: Session, input: CreateCompInput) {
    const scope = { tenantId: session.tenantId };

    const employee = await employeeRepository.findById(scope, input.employeeId);
    if (!employee) {
      throw badRequest("Employee does not exist in this tenant");
    }

    const approver = await userRepository.findById(input.assignedApproverId);
    if (!approver || approver.tenantId !== session.tenantId) {
      throw badRequest("Assigned approver is invalid for tenant");
    }

    const approverPolicy = await adminSettingRepository.findByKey(scope, "COMP_CHANGE_APPROVER_ROLE");
    const requiredRole = (approverPolicy?.valueJson.requiredRole as string | undefined) ?? "HR_MANAGER";
    if (approver.role !== requiredRole) {
      throw badRequest(`Approver must have role ${requiredRole}`);
    }

    const created = await compensationRepository.create(scope, {
      employeeId: input.employeeId,
      proposedByUserId: session.userId,
      type: input.type,
      amountCents: input.amountCents,
      currency: input.currency,
      reason: input.reason,
      effectiveDate: input.effectiveDate,
    });

    const approval = await approvalRepository.create(scope, {
      entityType: "COMPENSATION_CHANGE",
      entityId: created.id,
      requestedByUserId: session.userId,
      assignedApproverId: input.assignedApproverId,
    });

    await auditService.log(session, {
      action: "COMP_CHANGE_DRAFT_CREATED",
      entityType: "CompensationChange",
      entityId: created.id,
      metadata: { approvalId: approval.id, amountCents: created.amountCents },
    });

    return {
      compensation: created,
      approval,
    };
  },

  async submitCompensationChange(session: Session, changeId: string, comment?: string) {
    const scope = { tenantId: session.tenantId };
    const change = await compensationRepository.findById(scope, changeId);

    if (!change) {
      throw notFound("Compensation change not found");
    }

    // SENIOR NOTE: Workflow integrity depends on blocking transitions that skip required states.
    if (change.status !== "DRAFT") {
      throw badRequest(`Only DRAFT changes can be submitted; current status is ${change.status}`);
    }

    const updated = await compensationRepository.updateStatus(scope, change.id, "SUBMITTED", {
      submittedAt: new Date().toISOString(),
    });

    const directApproval = await approvalRepository.findByEntity(
      scope,
      "COMPENSATION_CHANGE",
      change.id,
    );

    if (directApproval) {
      await notificationService.enqueueApprovalAssigned(
        session,
        directApproval.assignedApproverId,
        directApproval.id,
      );
    }

    await auditService.log(session, {
      action: "COMP_CHANGE_SUBMITTED",
      entityType: "CompensationChange",
      entityId: change.id,
      metadata: { comment: comment ?? null },
    });

    return updated;
  },
};

