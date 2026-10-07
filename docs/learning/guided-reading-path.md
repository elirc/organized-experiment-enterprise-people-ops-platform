# Guided Reading Path

> **Expansion cap.** This guide set was expanded to roughly 4x, not the 5-7x originally targeted. The codebase is 59 files under `src/` plus the Prisma schema, 2,978 lines in total (counted with `wc -l`); ten of those files are near-identical route wrappers. Further material would be padding. Everything below cites lines that were read, and checks marked *(ran)* were executed with `node --experimental-strip-types --test` against the real source through a scratch import hook (see `docs/architecture/README.md`).

**Read this first:** as committed, `src/lib/api/withApiHandler.ts` does not parse, because its header comment at line 3 contains `*/` (inside `src/app/api/**/route.ts`). Step 1 below starts there.

### How each step's exercise works

Every step ends with a **Goal** and a **Check**. The check is something you can verify by reading, by running a scratch test, or (where marked) only once dependencies are installed. Steps go roughly junior to senior.

## Step 1 — src/lib/api/withApiHandler.ts
**Why read this:** This is the first hard boundary every protected API request crosses.
**What to look for:** Session resolution, permission checks, and schema parsing order.
**What to trace:** Called by `src/app/api/**/route.ts`; calls `resolveSessionFromRequest`, `assertPermission`, and each route handler.
**What a junior would likely miss:** Running business logic before validation/auth.
**Line anchors:** session line 34, permission line 35, JSON parse 40-45, `safeParse` 46-51, handler call 56-61, error mapping 64-70.
**Also notice:** line 3's comment `src/app/api/**/route.ts` closes the block comment early; line 59 forwards `params` without awaiting it; line 69 discards unknown errors silently.
**Goal:** state the order of checks and what each failure returns. **Check:** 401 → 403 → 400 (invalid JSON) → 400 (schema) → handler; *(ran)* an `EMPLOYEE` sending invalid JSON to an `EMPLOYEE_WRITE` handler gets 403, proving permission precedes parsing.

## Step 2 — src/lib/auth/session.ts
**Why read this:** Session construction is where tenant identity becomes trusted context.
**What to look for:** Header extraction and user-to-tenant verification.
**What to trace:** Called by `withApiHandler`; calls `userRepository.findById`.
**What a junior would likely miss:** Not checking the user actually belongs to the provided tenant header.
**Line anchors:** headers 13-14, missing-header 401 at 16-18, tenant comparison 23, role taken from the stored user at 30.
**Goal:** explain why a header-trusting session is still not authentication. **Check:** you can say that knowing a user id is enough to become that user, and that *(ran)* `u_hr_acme` + `tenant_globex` is rejected with 401 while `u_admin_acme` + `tenant_acme` would be accepted from anyone.

## Step 3 — src/lib/auth/permissions.ts
**Why read this:** Central RBAC policy lives here.
**What to look for:** `Permission` union + `permissionMatrix` + `assertPermission()`.
**What to trace:** Called from `withApiHandler` before services run.
**What a junior would likely miss:** Scattering role checks across routes and making audits impossible.
**Line anchors:** `Permission` union 11-24, `permissionMatrix` 26-40, `assertPermission` 42-49.
**Goal:** list every permission the `EMPLOYEE` role has. **Check:** exactly one, `TASK_READ` (line 34); *(ran)* looping all 13 permissions through `assertPermission` with an `EMPLOYEE` session allowed only that one.

## Step 4 — src/services/employeeService.ts
**Why read this:** Shows service-layer orchestration with repository calls and audit logging.
**What to look for:** Cross-entity checks (`orgUnit`, `manager`) before write.
**What to trace:** Called by employee routes; calls `employeeRepository`, `orgUnitRepository`, `auditService`.
**What a junior would likely miss:** Assuming schema validation is enough and skipping relational integrity checks.
**Line anchors:** `createEmployee` 38-72 (email 41-44, org 46-49, manager 51-56), `updateEmployee` 74-105.
**Also notice:** no `employeeNumber` uniqueness check, and no rule that `managerId` differs from the employee being updated.
**Goal:** find two integrity rules this service does not enforce. **Check:** *(ran)* a second `A-100` is accepted, and `PATCH emp_acme_2 { managerId: "emp_acme_2" }` makes the employee their own manager.

## Step 5 — src/repositories/employeeRepository.ts
**Why read this:** Tenant isolation is enforced at data access layer.
**What to look for:** Every query filters by `scope.tenantId`.
**What to trace:** Called by employee/reporting services; calls `store` from mock DB.
**What a junior would likely miss:** Querying by ID without tenant filter.
**Line anchors:** `list` 33-36, `findById` 38-43, `findByEmail` 45-50, `create` 52-71, `update` 73-96 (the `terminatedAt` rule at 88-91).
**Goal:** find the field the repository changes that the caller did not ask it to. **Check:** `terminatedAt`, which is set on termination and *(ran)* kept when the employee is re-activated.

## Step 6 — src/services/compensationService.ts
**Why read this:** Core workflow creation/submission logic.
**What to look for:** Approver policy validation and DRAFT-only submit transition guard.
**What to trace:** Called by compensation routes; calls compensation/approval/admin-setting repositories and notification/audit services.
**What a junior would likely miss:** Allowing submit from non-DRAFT status.
**Line anchors:** `createCompensationDraft` 34-81 (employee 37-40, approver 42-45, policy 47-51, writes 53-68, audit 70-75), `submitCompensationChange` 83-122 (guard 92-94).
**Also notice:** the approval is created at draft time (63-68), not at submit time; there is no "approver is not the proposer" rule.
**Goal:** explain why creating the approval at draft time weakens the submit guard. **Check:** the approval is already `PENDING` before submission, so the decision endpoint can act on a `DRAFT` (*(ran)*: `DRAFT -> APPROVED` with `submittedAt` undefined).

## Step 7 — src/services/approvalService.ts
**Why read this:** State transition coordination between approval and compensation entities.
**What to look for:** Assigned-approver ownership check and pending-only decision rule.
**What to trace:** Called by approval decision route; calls approval repository, compensation repository, notification/audit services.
**What a junior would likely miss:** Letting any HR user decide approvals not assigned to them.
**Line anchors:** lookup 25-28, assignee check 30-32 (returns 400), pending check 34-36, write 38-41, compensation update 43-56, notification 58-63, audit 65-70.
**Goal:** name the missing guard and the status-code mistake. **Check:** no `compensation.status === "SUBMITTED"` check; the assignee check uses `badRequest` (400) where `forbidden` (403) fits. Both *(ran)*.

## Step 8 — src/repositories/approvalRepository.ts
**Why read this:** Shows entity-linked workflow query patterns with tenant scope.
**What to look for:** `findByEntity()` and tenant filters in decision updates.
**What to trace:** Called by compensation/approval services.
**What a junior would likely miss:** Missing tenant guard on lookup by `approvalId`.
**Line anchors:** `create` 20-34, `findById` 36-39, `listForApprover` 41-46, `findByEntity` 48-60, `updateDecision` 62-87.
**Goal:** find the well-built method nobody uses. **Check:** `listForApprover`; `grep -rn listForApprover src` matches only its definition, so approvers have no queue endpoint.

## Step 9 — src/services/notificationService.ts
**Why read this:** Background job enqueue + processing shape.
**What to look for:** Queue transitions (`QUEUED -> PROCESSING -> COMPLETED/FAILED`).
**What to trace:** Called by compensation/approval services and `src/jobs/processNotificationJobs.ts`; calls notification repository and audit service.
**What a junior would likely miss:** No idempotency strategy for retries.
**Line anchors:** `enqueueApprovalAssigned` 14-22, `enqueueCompensationDecision` 24-37 (type string at 33), `processNextJob` 39-67 (catch 62-66).
**Goal:** predict what one failing job does to the rest of the batch. **Check:** the catch returns `processed: false`, so the worker stops; *(ran)* the second job stayed `QUEUED` until the next run and the failed one was never retried.

## Step 10 — src/repositories/notificationJobRepository.ts
**Why read this:** Demonstrates queue persistence primitives and lock-emulation risk.
**What to look for:** `takeNextQueued()` processing claim and status updates.
**What to trace:** Called by notification service.
**What a junior would likely miss:** Racing workers claiming the same job.
**Line anchors:** `enqueue` 19-33, `takeNextQueued` 35-56 (lock note at 47), `markComplete` 58-73, `markFailed` 75-91.
**Goal:** explain why `takeNextQueued` takes no tenant scope. **Check:** a worker serves all tenants; the job's own `tenantId` is used for the follow-up writes (`notificationService.ts:45`). In Postgres the claim would need `SELECT ... FOR UPDATE SKIP LOCKED`, as the line-47 comment says.

## Step 11 — src/services/reportingService.ts
**Why read this:** Example reporting aggregation built from domain repositories.
**What to look for:** `headcountByOrgUnit()` and ACTIVE-only counting logic.
**What to trace:** Called by reports route; calls employee/orgUnit repositories.
**What a junior would likely miss:** Inflating headcount by including terminated employees.
**Line anchors:** parallel loads 15-18, per-org count 20-25 (`ACTIVE` filter at 23).
**Goal:** say whether headcount rolls up the org tree. **Check:** it does not; *(ran)* Executive shows 0 although Engineering (its child) has an active employee.

## Step 12 — src/app/api/approvals/[approvalId]/decision/route.ts
**Why read this:** Good route-level example that stays thin.
**What to look for:** Route declares permission and defers all logic.
**What to trace:** Calls `withApiHandler`, then approval service.
**What a junior would likely miss:** Cramming decision logic into route file.
**Line anchors:** the whole route is lines 12-17.
**Goal:** compare it with `src/app/api/audit-logs/route.ts`. **Check:** the audit route is the one route with logic of its own (query-string parsing at lines 14-17), and it is also where the unbounded/negative `limit` gap lives.

## Step 13 — src/tests/auth-permissions.test.ts
**Why read this:** Demonstrates API boundary auth regression test style.
**What to look for:** Request header setup + status/code assertions.
**What to trace:** Calls employee route `GET` and exercises handler stack.
**What a junior would likely miss:** Only testing success path, not forbidden path.
**Line anchors:** `resetStore` in `beforeEach` 14-16, request 20-26, assertions 31-32.
**Goal:** predict whether this test passes as committed. **Check:** it should fail at import time, because the route imports the unparseable `withApiHandler.ts`. Expected, not run: needs vitest.

## Step 14 — src/tests/state-transition.test.ts
**Why read this:** Covers state-machine safety.
**What to look for:** Non-DRAFT submit rejection assertion.
**What to trace:** Calls `compensationService.submitCompensationChange()`.
**What a junior would likely miss:** Transition edge cases around already-decided states.
**Line anchors:** direct store mutation at 20, call and assertion 28-30.
**Goal:** write the missing sibling test. **Check:** a test that creates a draft, decides its approval **without** submitting, and expects a rejection. Today it would fail, which is the point (the scratch suite asserts the current, buggy behavior).

## Step 15 — src/lib/db/mockStore.ts and src/lib/db/mockData.ts
**Why read this:** every repository reads and writes this one object.
**What to look for:** `clone` (line 34), the exported `store` (line 49), `resetStore` (lines 51-63); the seed identities in `mockData.ts:28-70`.
**Goal:** explain why tests call `resetStore()` instead of re-importing. **Check:** `store` is a module singleton; `resetStore` replaces its arrays in place so every repository that imported `store` sees the fresh data.

## Step 16 — src/components/Dashboard.tsx and src/hooks/*.ts
**Why read this:** the only consumer of the API in the repo.
**What to look for:** loading branch (`Dashboard.tsx:30-32`) but no error branch; the hooks return `data.data` without checking `response.ok` (`useEmployees.ts:26-28`, `useTasks.ts:25-27`, `useHeadcountReport.ts:24-26`); only `useCreateEmployee` checks (line 39).
**Goal:** predict what the dashboard shows if the demo user is changed to `u_emp_acme`. **Check:** employees and headcount calls get 403, the hooks resolve to `undefined`, and the cards render empty lists with no error message; tasks render (0 rows). Not run: needs Next/React.

## Step 17 — src/jobs/processNotificationJobs.ts
**Why read this:** the async boundary's entry point.
**Goal:** find who calls it. **Check:** nobody; it is referenced only in a comment (`notificationService.ts:3`) and `package.json` has no script for it.
