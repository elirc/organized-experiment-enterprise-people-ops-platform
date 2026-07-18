# Request Lifecycle

Request: List employees as HR manager
1. `src/app/api/employees/route.ts` — `GET` exports handler with `permission: "EMPLOYEE_READ"`.
2. `src/lib/api/withApiHandler.ts` — resolves session and runs `assertPermission`.
3. `src/lib/auth/session.ts` — verifies `x-user-id` + `x-tenant-id` against user repository.
4. `src/services/employeeService.ts` — `listEmployees()` orchestrates tenant-scoped list.
5. `src/repositories/employeeRepository.ts` — `list()` filters by `tenantId`.
6. Returns 200 with `{ ok: true, data: Employee[] }`.

Request: Create compensation draft
1. `src/app/api/compensation-changes/route.ts` — `POST` with `COMP_CHANGE_CREATE` permission.
2. `src/lib/api/withApiHandler.ts` — authenticates, authorizes, and parses with `createCompensationChangeSchema`.
3. `src/lib/validation/compensationSchemas.ts` — validates type/amount/effectiveDate fields.
4. `src/services/compensationService.ts` — `createCompensationDraft()` enforces employee/approver/policy rules.
5. `src/repositories/compensationRepository.ts` — `create()` inserts DRAFT change scoped by tenant.
6. `src/repositories/approvalRepository.ts` — `create()` inserts linked pending approval.
7. Returns 200 with `{ compensation, approval }`.

Request: Reject unauthorized role on protected endpoint (rejection path)
1. `src/app/api/employees/route.ts` — `GET` endpoint is requested.
2. `src/lib/api/withApiHandler.ts` — calls `assertPermission(session, "EMPLOYEE_READ")`.
3. `src/lib/auth/permissions.ts` — `assertPermission()` throws `FORBIDDEN` for role `EMPLOYEE`.
4. `src/lib/api/withApiHandler.ts` — catches `AppError` and returns standardized error response.
5. Returns 403 with `{ ok: false, error: { code: "FORBIDDEN", message } }`.

Request: Decide approval and transition compensation state
1. `src/app/api/approvals/[approvalId]/decision/route.ts` — `POST` with `COMP_CHANGE_APPROVE` permission.
2. `src/lib/api/withApiHandler.ts` — authenticates, authorizes, validates with `decideApprovalSchema`.
3. `src/services/approvalService.ts` — `decideCompensationApproval()` checks assignee ownership + pending status.
4. `src/repositories/approvalRepository.ts` — `updateDecision()` updates approval decision.
5. `src/repositories/compensationRepository.ts` — `updateStatus()` applies APPROVED/REJECTED state.
6. `src/services/notificationService.ts` — queues async decision notification job.
7. Returns 200 with `{ approval, compensation }`.
