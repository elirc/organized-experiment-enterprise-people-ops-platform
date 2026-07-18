# Load-Bearing Files

## src/lib/api/withApiHandler.ts
- What it does: Unified API boundary for auth, RBAC, validation, and error response normalization.
- What calls it: `src/app/api/**/route.ts` files.
- What it calls: `src/lib/auth/session.ts`, `src/lib/auth/permissions.ts`, Zod schemas, route handlers.
- What would break or become insecure if wrong: Endpoints may skip auth/validation and leak data.
- What a junior engineer would likely miswrite here: Body parsing before permission checks or inconsistent error contracts.

## src/lib/auth/permissions.ts
- What it does: Canonical permission-to-role policy map and guard function.
- What calls it: `src/lib/api/withApiHandler.ts`.
- What it calls: `src/lib/errors/appError.ts`.
- What would break or become insecure if wrong: Overly permissive access across sensitive HR domains.
- What a junior engineer would likely miswrite here: Duplicating role checks in routes and drifting policies.

## src/repositories/employeeRepository.ts
- What it does: Tenant-scoped employee data access.
- What calls it: `src/services/employeeService.ts`, `src/services/reportingService.ts`.
- What it calls: `src/lib/db/mockStore.ts`, `src/lib/utils/id.ts`.
- What would break or become insecure if wrong: Cross-tenant employee exposure or wrong updates.
- What a junior engineer would likely miswrite here: Looking up by employee ID without tenant filter.

## src/services/compensationService.ts
- What it does: Creates compensation drafts and enforces DRAFT-only submission workflow.
- What calls it: `src/app/api/compensation-changes/route.ts`, `src/app/api/compensation-changes/[changeId]/submit/route.ts`.
- What it calls: compensation/approval/admin-setting repos plus audit and notification services.
- What would break or become insecure if wrong: Invalid compensation state transitions and policy bypass.
- What a junior engineer would likely miswrite here: Letting submit happen from APPROVED/REJECTED states.

## src/services/approvalService.ts
- What it does: Applies approval decisions and cascades compensation state changes.
- What calls it: `src/app/api/approvals/[approvalId]/decision/route.ts`.
- What it calls: `src/repositories/approvalRepository.ts`, `src/repositories/compensationRepository.ts`, `src/services/notificationService.ts`.
- What would break or become insecure if wrong: Unauthorized users could approve requests; inconsistent workflow state.
- What a junior engineer would likely miswrite here: Skipping assigned-approver ownership check.

## src/repositories/notificationJobRepository.ts
- What it does: Queue persistence + job claim and completion transitions.
- What calls it: `src/services/notificationService.ts`.
- What it calls: `src/lib/db/mockStore.ts`, `src/lib/utils/id.ts`.
- What would break or become insecure if wrong: Duplicate processing or lost async events.
- What a junior engineer would likely miswrite here: Forgetting atomic claim semantics during dequeue.

## src/services/adminSettingService.ts
- What it does: Tenant-scoped admin config read/update with audit trail.
- What calls it: `src/app/api/admin/settings/[key]/route.ts`.
- What it calls: `src/repositories/adminSettingRepository.ts`, `src/services/auditService.ts`.
- What would break or become insecure if wrong: Policy misconfiguration or untraceable config drift.
- What a junior engineer would likely miswrite here: Writing settings without auditing actor and key.

## src/services/reportingService.ts
- What it does: Headcount aggregation across employee/org-unit data.
- What calls it: `src/app/api/reports/headcount/route.ts`.
- What it calls: `src/repositories/employeeRepository.ts`, `src/repositories/orgUnitRepository.ts`.
- What would break or become insecure if wrong: Operational reporting becomes inaccurate.
- What a junior engineer would likely miswrite here: Counting all employees regardless of status.
