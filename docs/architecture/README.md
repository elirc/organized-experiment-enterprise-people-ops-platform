# Architecture Overview

This project is a Workday-like enterprise People + Operations platform with explicit backend boundaries for employees, org hierarchy, compensation workflow, approvals, tasks, reporting, audit logs, and admin settings.

## Top-Level Layers

- `src/app/api/**/route.ts`: REST entrypoints. Example: `src/app/api/employees/route.ts`.
- `src/lib/api/withApiHandler.ts`: shared boundary for session resolution, RBAC checks, and Zod validation.
- `src/lib/auth/*`: auth/session and centralized permission map (`src/lib/auth/session.ts`, `src/lib/auth/permissions.ts`).
- `src/lib/validation/*`: Zod schemas for request payloads.
- `src/services/*`: business logic and workflow invariants (for example `src/services/compensationService.ts`).
- `src/repositories/*`: tenant-scoped data access operations (`src/repositories/employeeRepository.ts`, etc).
- `src/lib/db/mockStore.ts` + `src/lib/db/mockData.ts`: in-memory learning-mode persistence.
- `prisma/schema.prisma`: production data model for PostgreSQL + Prisma migration path.
- `src/jobs/processNotificationJobs.ts`: background worker entrypoint for queued notifications.
- `src/components/*`, `src/hooks/*`, `src/app/page.tsx`: thin frontend consuming REST APIs.

## Why This Structure

- Route handlers stay thin and auditable.
- Auth, permissions, and validation are centralized.
- Services own business rules and state transitions.
- Repositories are the only data access boundary, making tenant scoping reviewable.
- Data mode can evolve from mock store to Prisma/Postgres without rewriting service logic.

> **Correction to the last bullet (verified by reading):** there is no data-mode switch in the code today. `src/lib/db/prisma.ts` mentions `DATA_MODE="prisma"` only in its header comment (line 3); nothing imports `prisma` from it (`grep` for `@/lib/db/prisma` returns no importers), and every repository imports `store` from `src/lib/db/mockStore.ts` directly (for example `src/repositories/employeeRepository.ts:8`). Moving to Postgres means rewriting all nine repositories, not flipping a flag. Service code would indeed stay the same, because services only talk to repository objects.

## Scope of these docs and the expansion cap

These guides were refined and expanded in place. The user target was a 5-7x expansion; **expansion is capped at roughly 4x**. The codebase is 59 files under `src/` plus `prisma/schema.prisma` (2,978 lines combined, counted with `wc -l`), and 10 of those files are one-screen route wrappers. Every trace, quote and finding below is tied to a file and line that was read; going further would mean repeating the same twelve-line route shape or inventing scenarios the code does not have.

What the expansion added, per file:

| Doc | What it now contains |
| --- | --- |
| `docs/architecture/README.md` (this file) | file inventory, layer map with line anchors, verification log, findings index |
| `docs/architecture/auth-and-permissions.md` | full permission matrix, session trace with code, authorization gaps, exercises |
| `docs/architecture/domain-model.md` | corrected ER diagram, field-level entity notes, state machines, mock-vs-Prisma invariants |
| `docs/architecture/request-lifecycle.md` | line-by-line `withApiHandler` walk, error mapping table, debugging scenarios |
| `docs/learning/*.md` | traces with `file:line`, Goal/Check ladders, test inventory, verified findings |

## File inventory (counted with `git ls-files`)

| Area | Files | Notes |
| --- | --- | --- |
| `src/app/api/**/route.ts` | 10 | each one is a `withApiHandler({...})` call; none contains business logic |
| `src/services/` | 9 | `employee`, `orgUnit`, `compensation`, `approval`, `task`, `reporting`, `audit`, `adminSetting`, `notification` |
| `src/repositories/` | 9 | all read and write the in-memory `store` |
| `src/lib/validation/` | 5 | Zod schemas, one file per domain |
| `src/lib/auth/` | 3 | `session.ts`, `permissions.ts`, `roles.ts` (`Roles` is exported but never imported anywhere) |
| `src/lib/db/` | 3 | `mockData.ts` (seed), `mockStore.ts` (mutable store + `resetStore`), `prisma.ts` (unused) |
| `src/hooks/` | 4 | React Query hooks using hard-coded demo headers |
| `src/components/` | 2 | `Dashboard.tsx`, `QueryProvider.tsx` |
| `src/tests/` | 4 | one `it(...)` each, so 4 test cases total |
| `src/jobs/` | 1 | `processNotificationJobs.ts` (nothing in `package.json` runs it) |

## Layer map with anchors

```
HTTP request
  -> src/app/api/<resource>/route.ts          e.g. src/app/api/employees/route.ts:12-21
  -> src/lib/api/withApiHandler.ts            session (line 34), permission (35), body parse (39-54), handler (56-61), errors (64-70)
       -> src/lib/auth/session.ts             headers + user/tenant check (13-25)
       -> src/lib/auth/permissions.ts         permissionMatrix (26-40), assertPermission (42-49)
  -> src/services/<domain>Service.ts          business rules, audit writes
  -> src/repositories/<entity>Repository.ts   tenant filter on every read/update
  -> src/lib/db/mockStore.ts                  module-level `store` object (line 49)
```

The response envelope is defined once in `src/lib/http/http.ts:8-31`: success is `{ ok: true, data }`, failure is `{ ok: false, error: { code, message } }`.

## Verification log (what was actually run)

No dependencies are installed (`node_modules` is absent), so `npm test` / `vitest` / `next build` were **not run**. Instead, the real source files were executed with Node 22.16 using `node --experimental-strip-types --test` plus a scratch-only module hook that (a) maps the `@/` alias to `src/`, (b) rewrites named imports into namespace imports so type-only imports do not fail, and (c) for one suite, stubs `zod` (which `withApiHandler.ts` imports only for the `ZodTypeAny` type). No repo file was changed. Two scratch suites were run:

- `findings.test.ts`: 17 tests against the real services, repositories and mock store: **17 pass**.
- `boundary.test.ts`: 7 tests against the real `withApiHandler` with a hand-written `{ safeParse }` object in place of a Zod schema: **7 pass, but only after the scratch hook patches the header comment described in finding 1**. Without that patch the file fails to parse (`ERR_INVALID_TYPESCRIPT_SYNTAX`).

Anything that needs `zod`, `next`, `react` or `vitest` at runtime (the Zod schemas themselves, the route files, the hooks, the four repo tests) is marked "not run: needs deps" wherever it comes up.

## Verified findings index

Each item was confirmed by reading the cited lines; items marked (ran) were also reproduced in the scratch suites.

1. **`withApiHandler.ts` does not parse (ran).** Its header comment, line 3, reads `* Called by: every route under src/app/api/**/route.ts.` The `*/` inside `**/` ends the block comment early, so `route.ts.` and line 4 become code. `node --check` on lines 1-6 alone reports `SyntaxError: Unexpected token '*'` at line 4. Every one of the 10 route files imports this module, so the API cannot build until the comment is fixed. `src/tests/auth-permissions.test.ts` imports `@/app/api/employees/route` and should fail in the same way (expected, not run: needs vitest).
2. **Approval can skip submission (ran).** `approvalService.decideCompensationApproval` (`src/services/approvalService.ts:25-56`) checks the approval's status but never the compensation change's status. A `DRAFT` change goes straight to `APPROVED` when its approval is decided, because the approval row is created at draft time (`src/services/compensationService.ts:63-68`).
3. **No separation of duties (ran).** `createCompensationDraft` validates the approver's tenant and role (`compensationService.ts:42-51`) but not `approver.id !== session.userId`. An `HR_MANAGER` can propose a change and approve it.
4. **Wrong approver gets 400, not 403 (ran).** `approvalService.ts:30-31` throws `badRequest(...)`.
5. **Notification job type mislabels rejections (ran).** `notificationService.ts:33` always enqueues `COMP_CHANGE_APPLIED`, including for `REJECTED`; no code ever sets compensation status `APPLIED`.
6. **One failed job halts the batch and is never retried (ran).** `notificationService.ts:62-66` returns `{ processed: false }` on failure, which makes `src/jobs/processNotificationJobs.ts:14-16` `break`. A `FAILED` job is never re-queued.
7. **Re-activated employees keep `terminatedAt` (ran).** `src/repositories/employeeRepository.ts:88-91` only sets `terminatedAt`, never clears it.
8. **Self-manager and duplicate employee numbers are accepted (ran).** `employeeService.ts:84-89` checks only that the manager exists; `createEmployee` (`employeeService.ts:38-72`) checks email but not `employeeNumber`, although `prisma/schema.prisma:126` declares `@@unique([tenantId, employeeNumber])`.
9. **`PEOPLE_MANAGER` can list every compensation change in the tenant.** `GET /api/compensation-changes` requires `COMP_CHANGE_CREATE` (`src/app/api/compensation-changes/route.ts:12-15`), which includes `PEOPLE_MANAGER` (`permissions.ts:31`), and `compensationService.listCompensationChanges` returns the whole tenant list (`compensationService.ts:30-32`).
10. **`?limit=-1` on the audit feed returns "all but the oldest" (ran).** `src/app/api/audit-logs/route.ts:14-17` only rejects `NaN`; `auditLogRepository.listRecent` passes the value to `slice(0, limit)` (`auditLogRepository.ts:50`).
11. **The notification worker is never wired.** `processNotificationJobs` is defined in `src/jobs/processNotificationJobs.ts:10` and referenced only in a comment in `notificationService.ts:3`; `package.json` has no script for it.

Details, reproduction steps and fix sketches are in `auth-and-permissions.md`, `request-lifecycle.md`, `domain-model.md` and `docs/learning/testing-rationale.md`.

## Exercise ladder: orienting yourself

1. **Junior. Goal:** find where a new endpoint's permission is declared. **Check:** you can point to the `permission:` key in any route file (for example `src/app/api/tasks/route.ts:13`) and to its row in `permissionMatrix` (`src/lib/auth/permissions.ts:34`).
2. **Junior. Goal:** explain why every repository method takes `scope: TenantScope`. **Check:** you can show one read that would leak without it (`employeeRepository.ts:40-42`) and one write that stamps it (`employeeRepository.ts:55`).
3. **Mid. Goal:** fix finding 1 without changing meaning. **Check:** `node --check` on the file's first six lines (BOM stripped) succeeds; `src/app/api/(any)/route.ts` or `src/app/api/<resource>/route.ts` both work as wording.
4. **Senior. Goal:** decide where a "compensation must be SUBMITTED before decision" rule belongs. **Check:** your answer names `approvalService.ts` between lines 36 and 38 (after the pending check, before `updateDecision`) and explains why putting it in the route would be wrong for this codebase's layering.
