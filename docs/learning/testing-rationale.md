# Testing Rationale

## `auth-permissions.test.ts` — rejects EMPLOYEE role for `GET /api/employees`
Why this matters: employee directory data should not be accessible to base employee role.
Production bug class caught: accidental broadening of endpoint permissions.
What a fuller suite would add: full role matrix across all protected endpoints and policy snapshot tests.

## `validation-boundary.test.ts` — rejects invalid employee payload schema
Why this matters: malformed payloads must fail before service logic executes.
Production bug class caught: runtime failures and partial writes from bad input.
What a fuller suite would add: schema fuzzing and contract tests for each endpoint payload.

## `state-transition.test.ts` — blocks submit when compensation status is not DRAFT
Why this matters: compensation workflows must enforce strict lifecycle ordering.
Production bug class caught: out-of-order transitions causing finance workflow inconsistencies.
What a fuller suite would add: full transition matrix tests and concurrent submit race tests.

## `data-isolation.test.ts` — tenant A query does not include tenant B employees
Why this matters: cross-tenant data leakage is a top-severity SaaS incident.
Production bug class caught: missing tenant filters in repository methods.
What a fuller suite would add: automated tenant-scope assertions for every repository query and integration tests against real Postgres constraints.

---

## Inventory (counted)

| File | `it(...)` cases | What it imports | Touches store? |
| --- | --- | --- | --- |
| `src/tests/auth-permissions.test.ts` | 1 | `GET` from `@/app/api/employees/route` | yes, `resetStore` in `beforeEach` |
| `src/tests/validation-boundary.test.ts` | 1 | `createEmployeeSchema` | no |
| `src/tests/state-transition.test.ts` | 1 | `compensationService`, `store` | yes, mutates `store.compensationChanges[0]` |
| `src/tests/data-isolation.test.ts` | 1 | `employeeRepository` | yes |

Total: **4 files, 4 test cases.** `vitest.config.ts` includes only `src/tests/**/*.test.ts` and maps `@` to `src`.

## Have these tests been run?

Not in this review: `node_modules` is absent and installs were out of scope, so `npm test` was **not run**. Two expectations follow from reading the code:

- `auth-permissions.test.ts` is expected to **fail at import**, because it loads `src/app/api/employees/route.ts`, which loads `src/lib/api/withApiHandler.ts`, whose header comment is a syntax error (line 3, `**/`). This was confirmed for the module itself with `node --check` and Node's TypeScript stripper; the vitest failure is inferred, not observed.
- The other three do not import `withApiHandler` and should pass. `state-transition.test.ts` was re-expressed in the scratch suite ("second submit fails"), and its logic passed.

## What was run instead

Two scratch suites (outside the repo) executed the real `src/` modules with `node --experimental-strip-types --test` and a small import hook. Results: **24 tests, 24 pass** (17 service/repository tests + 7 boundary tests; the boundary tests needed the hook to rewrite the broken comment on line 3 in memory). The suites were written to pin down current behavior, including the buggy parts, so several of them assert things a correct implementation would reject:

| Scratch test | Asserts current behavior | Code |
| --- | --- | --- |
| DRAFT can be approved | `status === "APPROVED"`, `submittedAt === undefined` | `approvalService.ts:43-56` |
| self-approval | proposer and approver are the same user, decision succeeds | `compensationService.ts:42-51` |
| wrong approver | `code === "BAD_REQUEST"`, `status === 400` | `approvalService.ts:30-32` |
| rejection job type | job type `COMP_CHANGE_APPLIED`, `payload.status === "REJECTED"` | `notificationService.ts:33` |
| re-activation | `terminatedAt` unchanged after `ACTIVE` | `employeeRepository.ts:88-91` |
| self-manager | `managerId === id` accepted | `employeeService.ts:84-89` |
| duplicate employee number | two `A-100` rows in Acme | `employeeService.ts:38-72` |
| case-sensitive email | `Employee@acme.com` accepted | `employeeRepository.ts:45-50` |
| failed job | `["FAILED", "QUEUED"]` after one run | `notificationService.ts:62-66`, `processNotificationJobs.ts:14-16` |
| negative limit | `listRecent(scope, -1)` returns 2 of 3 | `auditLogRepository.ts:50` |
| Promise params | handler sees `params.key === undefined` | `withApiHandler.ts:59` |

## Gaps in the committed suite, ordered by risk

1. **No test imports `withApiHandler` successfully**, which is how a syntax error in the API's most important file shipped. Even one passing route test would have caught it.
2. **No test of the approval path at all.** `approvalService` has zero coverage; the DRAFT-skip and self-approval findings live there.
3. **Isolation is tested for one repository out of nine.** `compensationRepository`, `approvalRepository` and `adminSettingRepository` hold the most sensitive data.
4. **One forbidden case out of 13 permissions x 5 roles = 65 cells.** A table-driven test over `permissionMatrix` is cheap.
5. **The worker is untested**, including its failure path.
6. **`validation-boundary.test.ts` asserts only `success === false`.** It would still pass if the schema rejected the payload for an unrelated reason (for example if `firstName` became required to be 3+ characters). Asserting on the issue paths (`workEmail`, `hiredAt`) makes the intent precise.
7. **`state-transition.test.ts` mutates the store directly** (`store.compensationChanges[0].status = "APPROVED"`, line 20) instead of driving the state through the service. It tests the guard, not the workflow.

## Exercise ladder

1. **Junior. Goal:** make the validation test specific. **Check:** assert that `result.error.issues.map(i => i.path[0])` contains `"workEmail"` and `"hiredAt"`. Not run: needs zod.
2. **Junior. Goal:** add an isolation test for compensation. **Check:** `compensationRepository.list({ tenantId: "tenant_globex" })` returns `[]` after reset (the only seeded change is Acme's, `mockData.ts:146-161`). This exact property was not in the scratch suite; it follows from `compensationRepository.ts:25`.
3. **Mid. Goal:** table-test the permission matrix. **Check:** one `it.each` over all role/permission pairs comparing `assertPermission` to an expected table; the scratch suite did this for the `EMPLOYEE` row only (*(ran)*, 1 of 13 allowed).
4. **Mid. Goal:** cover `approvalService`. **Check:** at least: assignee mismatch, already-decided, DRAFT rejected (fails today), happy path with notification enqueued.
5. **Senior. Goal:** add a route-level smoke test per route file. **Check:** importing each of the 10 route modules succeeds; this alone fails today and would have blocked the header-comment bug.
6. **Senior. Goal:** decide which current-behavior scratch assertions should become regression tests and which should be inverted. **Check:** inverted: DRAFT approval, self-approval, 400-vs-403, self-manager, duplicate number, re-activation `terminatedAt`, negative limit; kept as-is: employee task filtering, ACTIVE-only headcount, forged-tenant 401, DRAFT-only submit.
