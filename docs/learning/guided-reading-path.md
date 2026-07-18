# Guided Reading Path

## Step 1 — src/lib/api/withApiHandler.ts
**Why read this:** This is the first hard boundary every protected API request crosses.
**What to look for:** Session resolution, permission checks, and schema parsing order.
**What to trace:** Called by `src/app/api/**/route.ts`; calls `resolveSessionFromRequest`, `assertPermission`, and each route handler.
**What a junior would likely miss:** Running business logic before validation/auth.

## Step 2 — src/lib/auth/session.ts
**Why read this:** Session construction is where tenant identity becomes trusted context.
**What to look for:** Header extraction and user-to-tenant verification.
**What to trace:** Called by `withApiHandler`; calls `userRepository.findById`.
**What a junior would likely miss:** Not checking the user actually belongs to the provided tenant header.

## Step 3 — src/lib/auth/permissions.ts
**Why read this:** Central RBAC policy lives here.
**What to look for:** `Permission` union + `permissionMatrix` + `assertPermission()`.
**What to trace:** Called from `withApiHandler` before services run.
**What a junior would likely miss:** Scattering role checks across routes and making audits impossible.

## Step 4 — src/services/employeeService.ts
**Why read this:** Shows service-layer orchestration with repository calls and audit logging.
**What to look for:** Cross-entity checks (`orgUnit`, `manager`) before write.
**What to trace:** Called by employee routes; calls `employeeRepository`, `orgUnitRepository`, `auditService`.
**What a junior would likely miss:** Assuming schema validation is enough and skipping relational integrity checks.

## Step 5 — src/repositories/employeeRepository.ts
**Why read this:** Tenant isolation is enforced at data access layer.
**What to look for:** Every query filters by `scope.tenantId`.
**What to trace:** Called by employee/reporting services; calls `store` from mock DB.
**What a junior would likely miss:** Querying by ID without tenant filter.

## Step 6 — src/services/compensationService.ts
**Why read this:** Core workflow creation/submission logic.
**What to look for:** Approver policy validation and DRAFT-only submit transition guard.
**What to trace:** Called by compensation routes; calls compensation/approval/admin-setting repositories and notification/audit services.
**What a junior would likely miss:** Allowing submit from non-DRAFT status.

## Step 7 — src/services/approvalService.ts
**Why read this:** State transition coordination between approval and compensation entities.
**What to look for:** Assigned-approver ownership check and pending-only decision rule.
**What to trace:** Called by approval decision route; calls approval repository, compensation repository, notification/audit services.
**What a junior would likely miss:** Letting any HR user decide approvals not assigned to them.

## Step 8 — src/repositories/approvalRepository.ts
**Why read this:** Shows entity-linked workflow query patterns with tenant scope.
**What to look for:** `findByEntity()` and tenant filters in decision updates.
**What to trace:** Called by compensation/approval services.
**What a junior would likely miss:** Missing tenant guard on lookup by `approvalId`.

## Step 9 — src/services/notificationService.ts
**Why read this:** Background job enqueue + processing shape.
**What to look for:** Queue transitions (`QUEUED -> PROCESSING -> COMPLETED/FAILED`).
**What to trace:** Called by compensation/approval services and `src/jobs/processNotificationJobs.ts`; calls notification repository and audit service.
**What a junior would likely miss:** No idempotency strategy for retries.

## Step 10 — src/repositories/notificationJobRepository.ts
**Why read this:** Demonstrates queue persistence primitives and lock-emulation risk.
**What to look for:** `takeNextQueued()` processing claim and status updates.
**What to trace:** Called by notification service.
**What a junior would likely miss:** Racing workers claiming the same job.

## Step 11 — src/services/reportingService.ts
**Why read this:** Example reporting aggregation built from domain repositories.
**What to look for:** `headcountByOrgUnit()` and ACTIVE-only counting logic.
**What to trace:** Called by reports route; calls employee/orgUnit repositories.
**What a junior would likely miss:** Inflating headcount by including terminated employees.

## Step 12 — src/app/api/approvals/[approvalId]/decision/route.ts
**Why read this:** Good route-level example that stays thin.
**What to look for:** Route declares permission and defers all logic.
**What to trace:** Calls `withApiHandler`, then approval service.
**What a junior would likely miss:** Cramming decision logic into route file.

## Step 13 — src/tests/auth-permissions.test.ts
**Why read this:** Demonstrates API boundary auth regression test style.
**What to look for:** Request header setup + status/code assertions.
**What to trace:** Calls employee route `GET` and exercises handler stack.
**What a junior would likely miss:** Only testing success path, not forbidden path.

## Step 14 — src/tests/state-transition.test.ts
**Why read this:** Covers state-machine safety.
**What to look for:** Non-DRAFT submit rejection assertion.
**What to trace:** Calls `compensationService.submitCompensationChange()`.
**What a junior would likely miss:** Transition edge cases around already-decided states.
