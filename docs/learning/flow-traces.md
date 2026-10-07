# Flow Traces

> **How to read these traces.** Every step names `file:line`; line numbers were checked against the files as committed (each source file starts with a UTF-8 BOM, which does not shift line numbers). Steps marked *(ran)* were executed against the real service/repository code with `node --experimental-strip-types --test` and a scratch import hook (see `docs/architecture/README.md`, "Verification log"). Steps that go through a route file or Zod are *not run: needs deps*. All HTTP traces also assume the header-comment syntax error in `src/lib/api/withApiHandler.ts:3` has been fixed; as committed, no route can load.

## Flow: Create Employee (happy path CRUD)
1. `src/components/Dashboard.tsx:37-54` — user clicks `Add Mock Employee`, calling `createEmployee.mutate({...})` from `useCreateEmployee` (line 27). The payload is hard-coded: random `employeeNumber` `A-100`..`A-999` (line 42), `workEmail` with `Date.now()` (line 45), `orgUnitId: "ou_acme_eng"`, `managerId: "emp_acme_1"`.
2. `src/hooks/useCreateEmployee.ts:29-47` — fires `POST /api/employees` with `demoHeaders` (as `u_hr_acme`), throws on `!response.ok` (line 39), then invalidates `["employees"]` (line 46).
3. `src/app/api/employees/route.ts:17-21` — `POST` route handler for create, `permission: "EMPLOYEE_WRITE"`.
4. `src/lib/api/withApiHandler.ts:34-35` — checks session (`resolveSessionFromRequest`) and permission (`assertPermission`).
5. `src/lib/api/withApiHandler.ts:46` running `createEmployeeSchema` from `src/lib/validation/employeeSchemas.ts:10-19` — validates payload.
6. `src/services/employeeService.ts:38-72` — `createEmployee()` enforces email uniqueness (41-44, 409), org existence (46-49, 400) and manager existence (51-56, 400), in that order. It does **not** check `employeeNumber` uniqueness.
7. `src/repositories/employeeRepository.ts:52-71` — `create()` writes employee with `tenantId: scope.tenantId` (line 55) and `status: "ACTIVE"` (set by the service at `employeeService.ts:60`).
8. `src/services/employeeService.ts:64-69` — audit `EMPLOYEE_CREATED` with the work email.
9. Returns 200 `{ ok: true, data: Employee }`.

What can go wrong in this specific flow: the random employee number collides with the seeded `A-100`/`A-101` about 2 times in 900, and the duplicate is accepted (ran: a second `A-100` was stored). The Dashboard ignores mutation errors entirely (no `createEmployee.isError` branch in `Dashboard.tsx`).

## Flow: Employee Role Rejected on Employee List (permission rejection)
1. `src/tests/auth-permissions.test.ts:20-28` — builds request with `u_emp_acme` headers and calls the route's `GET` directly (no HTTP server).
2. `src/app/api/employees/route.ts:12-15` — `GET` route receives request, `permission: "EMPLOYEE_READ"`.
3. `src/lib/api/withApiHandler.ts:34` — runs `resolveSessionFromRequest()`.
4. `src/lib/auth/session.ts:20-25` — confirms user + tenant pairing; `u_emp_acme` is in `tenant_acme`.
5. `src/lib/auth/permissions.ts:46-47` — `assertPermission(..., "EMPLOYEE_READ")` throws `forbidden("Role EMPLOYEE is not allowed to perform EMPLOYEE_READ")`.
6. `src/lib/api/withApiHandler.ts:65-66` — catches `AppError` and serializes 403 response.
7. `src/tests/auth-permissions.test.ts:31-32` — test asserts status 403 and code `FORBIDDEN`.
8. Returns `{ ok: false, error: { code: "FORBIDDEN", message: "Role EMPLOYEE is not allowed to perform EMPLOYEE_READ" } }`.

Not run: needs vitest and zod (the route imports `createEmployeeSchema`). Steps 3-6 were reproduced on the real `withApiHandler` in the scratch suite with an `EMPLOYEE_WRITE` handler (403, handler not invoked).

## Flow: Submit Compensation Change From Draft (state transition)
1. `src/app/api/compensation-changes/[changeId]/submit/route.ts:12-17` — `POST` submit request.
2. `src/lib/api/withApiHandler.ts:34-54` — authenticates, authorizes with `COMP_CHANGE_SUBMIT`, parses schema. The body is required to be valid JSON even though every field is optional, so a client must send at least `{}`.
3. `src/lib/validation/compensationSchemas.ts:20-22` — `submitCompensationChangeSchema` parses optional `comment` (max 300).
4. `src/services/compensationService.ts:85-94` — `submitCompensationChange()` loads the change in the tenant (404 if missing) and checks current status is `DRAFT` (400 otherwise).
5. `src/repositories/compensationRepository.ts:54-79` — `updateStatus(..., "SUBMITTED", { submittedAt })` updates state.
6. `src/repositories/approvalRepository.ts:48-60` — `findByEntity()` resolves linked approval.
7. `src/services/notificationService.ts:14-22` — `enqueueApprovalAssigned()` queues an `APPROVAL_ASSIGNED` job with `{ approverUserId, approvalId }`.
8. `src/services/compensationService.ts:114-119` — audit `COMP_CHANGE_SUBMITTED`; the comment is stored only here, in `metadata.comment`.
9. Returns updated compensation change.

*(ran)* Submitting a fresh draft returned `SUBMITTED`, the first queued job had type `APPROVAL_ASSIGNED`, and a second submit rejected with "Only DRAFT changes can be submitted".

## Flow: Approval Decision Cascades to Compensation (workflow + validation)
1. `src/app/api/approvals/[approvalId]/decision/route.ts:12-17` — approver posts decision.
2. `src/lib/api/withApiHandler.ts:46` — enforces `COMP_CHANGE_APPROVE` (line 35) and runs `decideApprovalSchema.safeParse` (the earlier wording said `.parse`; `withApiHandler` only ever calls `safeParse`).
3. `src/lib/validation/compensationSchemas.ts:24-27` — `decision` must be `APPROVED` or `REJECTED`; `notes` 3-300 chars (required, even for approvals).
4. `src/services/approvalService.ts:25-36` — `decideCompensationApproval()` checks existence (404), assignee ownership (400, not 403) and that the **approval** is pending (400).
5. `src/repositories/approvalRepository.ts:62-87` — `updateDecision()` writes APPROVED/REJECTED, notes, `decidedAt`.
6. `src/repositories/compensationRepository.ts:54-79` via `approvalService.ts:43-56` — `updateStatus()` sets the change to the same status with `approvedAt` or `rejectedAt`. The change's current status is not checked.
7. `src/services/notificationService.ts:24-37` — `enqueueCompensationDecision()` queues a job whose type is `COMP_CHANGE_APPLIED` for both outcomes; the real outcome is only in `payload.status`.
8. `src/services/approvalService.ts:65-70` — audit `APPROVAL_DECIDED`.
9. Returns `{ approval, compensation }`.

Ordering hazard: the approval is written at step 5 before the change is loaded at step 6. If the change were missing, the request would 404 (`approvalService.ts:44-46`) **after** the approval was already marked decided, leaving them inconsistent. In the mock store this cannot happen through the API (both are created together), but it would matter with real persistence and no transaction.

*(ran)* Rejecting a draft's approval queued a job with `type: "COMP_CHANGE_APPLIED"` and `payload.status: "REJECTED"`.

## Flow: Background Notification Processing (async workflow)
1. `src/jobs/processNotificationJobs.ts:10-18` — worker loop calls `processNextJob()` at most 20 times. Nothing in the repo calls this function (no `package.json` script, no route).
2. `src/services/notificationService.ts:39-43` — `processNextJob()` requests queued job; returns `{ processed: false }` when none.
3. `src/repositories/notificationJobRepository.ts:35-56` — `takeNextQueued()` finds the first `QUEUED` job whose `availableAt <= now` across **all tenants**, marks it `PROCESSING` and increments `attempts`.
4. `src/services/notificationService.ts:47-49` — there is no send step; the code goes straight to `markComplete` (the comment at line 48 says a provider integration should go here). The earlier wording "executes simulated send branch" was inaccurate.
5. `src/repositories/notificationJobRepository.ts:58-73` — `markComplete()`, or on exception `markFailed()` (lines 75-91) via `notificationService.ts:62-63`.
6. `src/services/auditService.ts:19-30` — `log()` emits `NOTIFICATION_JOB_COMPLETED` with actor `"system"` (`notificationService.ts:52`).
7. `src/repositories/auditLogRepository.ts:21-35` — `append()` stores audit event scoped by the job's tenant.
8. The loop stops when the queue is empty, after 20 jobs, **or at the first failure**: the catch branch returns `processed: false` (`notificationService.ts:65`), which the worker treats as "queue empty" (`processNotificationJobs.ts:14-16`). The earlier wording "continues until queue empty" was incomplete.

*(ran)* With two queued jobs and `markComplete` forced to throw once, the first run left `["FAILED", "QUEUED"]` with `error: "provider down"`; a second run completed the remaining job; the failed one was never retried.

## Flow: Headcount report (read-only aggregation)
1. `src/hooks/useHeadcountReport.ts:20-28` — `GET /api/reports/headcount` with demo headers, query key `["report", "headcount"]`.
2. `src/app/api/reports/headcount/route.ts:11-14` — `permission: "REPORT_READ"`.
3. `src/services/reportingService.ts:13-26` — loads org units and employees in parallel (`Promise.all`, lines 15-18) and, for each org unit, counts employees with matching `orgUnitId` **and** `status === "ACTIVE"` (line 23).
4. Returns `[{ orgUnitId, orgUnitName, headcount }]` in org-unit order.

*(ran)* After setting `emp_acme_2` to `LEAVE`: `[["Executive", 0], ["Engineering", 1]]`. Note the count is direct, not rolled up: Executive shows 0 even though Engineering is its child (`mockData.ts:86`). The aggregation is O(org units x employees); fine for a demo, a `GROUP BY` in SQL later.

## Flow: Task list for an employee (row-level filtering)
1. `src/hooks/useTasks.ts:21-29` — `GET /api/tasks`.
2. `src/app/api/tasks/route.ts:12-15` — `TASK_READ`, the only permission the `EMPLOYEE` role has.
3. `src/services/taskService.ts:23-34` — loads all tenant tasks, then for `EMPLOYEE` keeps only tasks where the caller is owner or assignee:

```ts
    if (session.role === "EMPLOYEE") {
      // EMPLOYEE can only see tasks they own or are assigned.
      return tasks.filter(
        (task) => task.ownerUserId === session.userId || task.assigneeUserId === session.userId,
      );
    }
```

*(ran)* `u_emp_acme` sees 0 tasks; `u_hr_acme` and `u_mgr_acme` each see the 1 seeded task. Every non-employee role sees every task in the tenant, including a `PEOPLE_MANAGER` seeing HR's tasks for other teams.

## Flow: Admin setting change that alters compensation policy
1. `PUT /api/admin/settings/COMP_CHANGE_APPROVER_ROLE` → `src/app/api/admin/settings/[key]/route.ts:17-22`, `ADMIN_CONFIG_WRITE` (platform admin only).
2. `src/lib/validation/adminSettingSchemas.ts:10-12` — any JSON object under `valueJson`.
3. `src/services/adminSettingService.ts:24-40` → `adminSettingRepository.upsert` (`adminSettingRepository.ts:18-51`), then audit `ADMIN_SETTING_UPDATED` with `metadata: { key }` (the old and new values are not recorded).
4. The next `createCompensationDraft` reads it at `compensationService.ts:47-48`.

*(ran, by setting the value directly in the store)* `requiredRole: "NOT_A_ROLE"` makes every draft fail with "Approver must have role NOT_A_ROLE".

## Exercise ladder

1. **Junior. Goal:** trace `POST /api/tasks` yourself using the format above. **Check:** you cite `src/app/api/tasks/route.ts:17-21`, `taskSchemas.ts:10-17`, `taskService.ts:36-53`, `taskRepository.ts:28-47`, and note that `assigneeUserId` is never checked to be a real user in the tenant.
2. **Mid. Goal:** find the one flow where a write happens before a check that can fail. **Check:** the approval decision (step 5 before the 404 at `approvalService.ts:44-46`).
3. **Mid. Goal:** wire the worker. **Check:** you propose a separate process or a protected route that calls `processNotificationJobs()`, and explain why it should not run inside every web request (see the file's own pitfall note at `processNotificationJobs.ts:5`).
4. **Senior. Goal:** make the worker resilient. **Check:** a failure re-queues with `availableAt` in the future until a max-attempts limit, and the loop `continue`s instead of `break`ing; re-run the scratch "one failing job" case and both jobs end `COMPLETED` after the retry window.
