# Flow Traces

## Flow: Create Employee (happy path CRUD)
1. `src/components/Dashboard.tsx` — user clicks `Add Mock Employee`, calling mutation from `useCreateEmployee`.
2. `src/hooks/useCreateEmployee.ts` — fires `POST /api/employees`, then invalidates `["employees"]` query cache.
3. `src/app/api/employees/route.ts` — `POST` route handler for create.
4. `src/lib/api/withApiHandler.ts` — checks session (`resolveSessionFromRequest`) and permission (`assertPermission`).
5. `src/lib/validation/employeeSchemas.ts` — `createEmployeeSchema.safeParse()` validates payload.
6. `src/services/employeeService.ts` — `createEmployee()` enforces org/manager existence and email uniqueness.
7. `src/repositories/employeeRepository.ts` — `create()` writes employee scoped by tenant.
8. Returns `{ ok: true, data: Employee }`.

## Flow: Employee Role Rejected on Employee List (permission rejection)
1. `src/tests/auth-permissions.test.ts` — builds request with `u_emp_acme` headers and calls route.
2. `src/app/api/employees/route.ts` — `GET` route receives request.
3. `src/lib/api/withApiHandler.ts` — runs `resolveSessionFromRequest()`.
4. `src/lib/auth/session.ts` — confirms user + tenant pairing.
5. `src/lib/auth/permissions.ts` — `assertPermission(..., "EMPLOYEE_READ")` throws forbidden.
6. `src/lib/api/withApiHandler.ts` — catches `AppError` and serializes 403 response.
7. Test asserts status/code.
8. Returns `{ ok: false, error: { code: "FORBIDDEN" } }`.

## Flow: Submit Compensation Change From Draft (state transition)
1. `src/app/api/compensation-changes/[changeId]/submit/route.ts` — `POST` submit request.
2. `src/lib/api/withApiHandler.ts` — authenticates, authorizes with `COMP_CHANGE_SUBMIT`, parses schema.
3. `src/lib/validation/compensationSchemas.ts` — `submitCompensationChangeSchema` parses optional comment.
4. `src/services/compensationService.ts` — `submitCompensationChange()` checks current status is `DRAFT`.
5. `src/repositories/compensationRepository.ts` — `updateStatus(..., "SUBMITTED")` updates state.
6. `src/repositories/approvalRepository.ts` — `findByEntity()` resolves linked approval.
7. `src/services/notificationService.ts` — `enqueueApprovalAssigned()` queues async notification.
8. Returns updated compensation change.

## Flow: Approval Decision Cascades to Compensation (workflow + validation)
1. `src/app/api/approvals/[approvalId]/decision/route.ts` — approver posts decision.
2. `src/lib/api/withApiHandler.ts` — enforces `COMP_CHANGE_APPROVE` and parses decision schema.
3. `src/lib/validation/compensationSchemas.ts` — `decideApprovalSchema.parse` ensures valid enum + notes.
4. `src/services/approvalService.ts` — `decideCompensationApproval()` checks assignee ownership + pending status.
5. `src/repositories/approvalRepository.ts` — `updateDecision()` writes APPROVED/REJECTED.
6. `src/repositories/compensationRepository.ts` — `updateStatus()` mirrors workflow state.
7. `src/services/notificationService.ts` — `enqueueCompensationDecision()` queues producer-side notification.
8. Returns `{ approval, compensation }`.

## Flow: Background Notification Processing (async workflow)
1. `src/jobs/processNotificationJobs.ts` — worker loop invokes processing batch.
2. `src/services/notificationService.ts` — `processNextJob()` requests queued job.
3. `src/repositories/notificationJobRepository.ts` — `takeNextQueued()` claims job as `PROCESSING`.
4. `src/services/notificationService.ts` — executes simulated send branch.
5. `src/repositories/notificationJobRepository.ts` — `markComplete()` or `markFailed()` updates final state.
6. `src/services/auditService.ts` — `log()` emits `NOTIFICATION_JOB_COMPLETED` event.
7. `src/repositories/auditLogRepository.ts` — `append()` stores audit event scoped by tenant.
8. Worker continues until queue empty.
