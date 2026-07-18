/*
 * This file owns approval decisions and downstream compensation status updates.
 * Called by: src/app/api/approvals/[approvalId]/decision/route.ts.
 * Calls: approval and compensation repositories plus audit/notification services.
 * Junior pitfall: updating approval status without validating approver ownership.
 */

import { badRequest, notFound } from "@/lib/errors/appError";
import { approvalRepository } from "@/repositories/approvalRepository";
import { compensationRepository } from "@/repositories/compensationRepository";
import { Session } from "@/types/domain";

import { auditService } from "./auditService";
import { notificationService } from "./notificationService";

export const approvalService = {
  async decideCompensationApproval(
    session: Session,
    approvalId: string,
    decision: "APPROVED" | "REJECTED",
    notes: string,
  ) {
    const scope = { tenantId: session.tenantId };

    const approval = await approvalRepository.findById(scope, approvalId);
    if (!approval) {
      throw notFound("Approval request not found");
    }

    if (approval.assignedApproverId !== session.userId) {
      throw badRequest("Only the assigned approver can decide this request");
    }

    if (approval.status !== "PENDING") {
      throw badRequest(`Approval already decided with status ${approval.status}`);
    }

    const updatedApproval = await approvalRepository.updateDecision(scope, approvalId, decision, notes);
    if (!updatedApproval) {
      throw notFound("Approval request not found during update");
    }

    const compensation = await compensationRepository.findById(scope, approval.entityId);
    if (!compensation) {
      throw notFound("Compensation request missing for approval");
    }

    const compensationStatus = decision === "APPROVED" ? "APPROVED" : "REJECTED";
    const updatedCompensation = await compensationRepository.updateStatus(
      scope,
      compensation.id,
      compensationStatus,
      decision === "APPROVED"
        ? { approvedAt: new Date().toISOString() }
        : { rejectedAt: new Date().toISOString() },
    );

    await notificationService.enqueueCompensationDecision(
      session,
      compensation.proposedByUserId,
      compensation.id,
      compensationStatus,
    );

    await auditService.log(session, {
      action: "APPROVAL_DECIDED",
      entityType: "ApprovalRequest",
      entityId: approvalId,
      metadata: { decision, compensationId: compensation.id },
    });

    return {
      approval: updatedApproval,
      compensation: updatedCompensation,
    };
  },
};

// SENIOR NOTE: Review this boundary carefully; incorrect changes here can cause security, data integrity, or maintainability regressions.

