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

> Note on step 3: the "pending status" checked is the **approval's** status. The compensation change's status is not checked, so a change that was never submitted can be decided. See "Scenario D" below.

---

## Precondition: the boundary file currently does not parse

Before tracing anything, know that **`src/lib/api/withApiHandler.ts` is a syntax error as committed.** Its header comment (lines 1-6) contains, on line 3:

```
 * Called by: every route under src/app/api/**/route.ts.
```

The two characters `*/` inside `**/` close the `/* ... */` block, so the rest of line 3 and all of line 4 are parsed as code. Verified by running `node --check` on lines 1-6 (BOM removed): `SyntaxError: Unexpected token '*'`, reported at line 4. Running the full file through Node's TypeScript stripper fails the same way (`ERR_INVALID_TYPESCRIPT_SYNTAX`). Since all 10 route files import `withApiHandler`, none of the lifecycles below can execute until the comment is reworded (for example `src/app/api/<resource>/route.ts`). The rest of this document describes the logic as written, which was exercised by loading the file through a scratch hook that rewrites only that comment.

## `withApiHandler` line by line

`src/lib/api/withApiHandler.ts:29-72` returns the function that Next.js calls as `GET`/`POST`/`PATCH`/`PUT`:

| Lines | Step | Failure output |
| --- | --- | --- |
| 34 | `resolveSessionFromRequest(request)` | 401 `UNAUTHORIZED` (from `session.ts:17` or `:24`) |
| 35 | `assertPermission(session, config.permission)` | 403 `FORBIDDEN` (`permissions.ts:47`) |
| 37 | `let body = {} as TBody;` | routes without `schema` get `{}` and never read the body |
| 39-45 | `request.json()` inside `try` | 400 `VALIDATION_ERROR` "Request body must be valid JSON" |
| 46-51 | `config.schema.safeParse(raw)`; first issue only | 400 `VALIDATION_ERROR` with `issues[0].message` |
| 53 | `body = parsed.data` | parsed data (Zod strips unknown keys by default) replaces the raw body |
| 56-61 | `config.handler({ session, body, params, request })` | whatever the service throws |
| 63 | `jsonSuccess(result)` | always status 200, even for creates |
| 64-67 | `isAppError(error)` → `jsonError(code, message, status)` | 400/401/403/404/409 from `appError.ts:19-32` |
| 69 | anything else → 500 `INTERNAL_ERROR` "Unexpected server error" | the original error is discarded, not logged |

Ordering verified (ran, 7 scratch tests on the real file):

- An `EMPLOYEE` posting malformed JSON to an `EMPLOYEE_WRITE` handler gets **403** and the handler never runs, so permission is checked before the body is read.
- An allowed role posting `{bad` gets 400 with the exact JSON-error message above.
- A handler that throws `TypeError("boom")` produces 500 `INTERNAL_ERROR`.
- A request with no headers gets 401.
- Success is exactly `{ ok: true, data: [...] }`.

### The `params` contract

Line 59 forwards `routeContext?.params` unchanged:

```ts
        params: (routeContext?.params ?? ({} as TParams)) as TParams,
```

The scratch test showed that if `params` arrives as a `Promise` (which is how Next.js 15 types dynamic route params), `params.key` is `undefined`; if it arrives as a plain object, the key is read. `package.json` pins `next` to `^15.2.4`. Whether the dynamic routes (`[key]`, `[approvalId]`, `[changeId]`, `[employeeId]`) receive usable values therefore depends on Next 15's backward-compatible synchronous access to `params`, which Next documents as deprecated. Not run against Next itself (needs deps). The robust form is `const params = await routeContext?.params`.

### Error codes in one place

`src/lib/errors/appError.ts:19-32`:

| Helper | Code | Status | Thrown by (examples) |
| --- | --- | --- | --- |
| `badRequest` | `BAD_REQUEST` | 400 | `compensationService.ts:39`, `approvalService.ts:31`, `employeeService.ts:48` |
| `unauthorized` | `UNAUTHORIZED` | 401 | `session.ts:17`, `:24` |
| `forbidden` | `FORBIDDEN` | 403 | `permissions.ts:47` only |
| `notFound` | `NOT_FOUND` | 404 | `adminSettingService.ts:18`, `employeeService.ts:94`, `approvalService.ts:27` |
| `conflict` | `CONFLICT` | 409 | `employeeService.ts:43`, `orgUnitService.ts:30` |

Note that validation failures use the code `VALIDATION_ERROR` (built inline at `withApiHandler.ts:44` and `:50`), not `BAD_REQUEST`, so clients see two different 400 codes.

## Scenario traces with line numbers

### Scenario A: `PATCH /api/employees/emp_acme_2` with `{ "status": "TERMINATED" }` as `u_hr_acme`

1. `src/app/api/employees/[employeeId]/route.ts:12-16` — `EMPLOYEE_WRITE`, `updateEmployeeSchema`.
2. `withApiHandler.ts:34-35` — `HR_MANAGER` passes.
3. `src/lib/validation/employeeSchemas.ts:21-30` — every field optional; `.refine` requires at least one key, so `{}` is rejected with "At least one field must be provided".
4. `employeeService.ts:74-105` — `orgUnitId`/`managerId` not present, so no reference checks; calls `employeeRepository.update`.
5. `employeeRepository.ts:73-96` — tenant-scoped `findIndex`, spreads input, sets `terminatedAt` (lines 88-91).
6. `employeeService.ts:97-102` — audit `EMPLOYEE_UPDATED` with `changedFields: ["status"]`.
7. Response: 200 `{ ok: true, data: Employee }` with `terminatedAt` set.

Side effect to notice: the headcount report drops by one for Engineering, because `reportingService.ts:23` counts only `ACTIVE`. Verified (ran) with `LEAVE`: Executive 0, Engineering 1.

### Scenario B: `POST /api/org-units` with a duplicate code

1. `src/app/api/org-units/route.ts:17-21` — `ORGUNIT_WRITE` (admin and HR manager only).
2. `orgUnitSchemas.ts:10-14` — `code` 2-20 chars.
3. `orgUnitService.ts:28-31` — `findByCode` finds `ENG` in Acme and throws `conflict(...)`.
4. Response: 409 `{ ok: false, error: { code: "CONFLICT", message: "Org unit code already exists in this tenant" } }`.

Globex creating `ENG` succeeds, because `findByCode` filters by tenant (`orgUnitRepository.ts:31`).

### Scenario C: `GET /api/audit-logs?limit=5` as `u_hr_acme`

1. `src/app/api/audit-logs/route.ts:11-19`:

```ts
    const limitParam = new URL(request.url).searchParams.get("limit");
    const limit = limitParam ? Number(limitParam) : 50;

    return auditService.listRecent(session, Number.isNaN(limit) ? 50 : limit);
```

2. `auditService.ts:32-34` → `auditLogRepository.listRecent` (`auditLogRepository.ts:45-51`): filter by tenant, sort newest first by ISO string, `slice(0, limit)`.

Edge cases (repository behavior ran; route not run, needs deps): `limit=-1` returns all but the oldest entry (verified with three entries: two returned), `limit=0` returns nothing, `limit=1e9` returns everything (no upper bound), `limit=2.5` behaves like 2 because `slice` truncates.

### Scenario D: approving a change nobody submitted

1. `POST /api/compensation-changes` as `u_mgr_acme` with `assignedApproverId: "u_hr_acme"` → `compensationService.ts:34-81` creates the change (`DRAFT`) **and** a `PENDING` approval, and returns both ids.
2. `POST /api/approvals/<approvalId>/decision` as `u_hr_acme` → `approvalService.ts:25-36` passes (approval exists, caller is assignee, approval is `PENDING`).
3. `approvalService.ts:43-56` loads the change and sets it to `APPROVED` without looking at `compensation.status`.

Result (ran): status `APPROVED`, `submittedAt` undefined, and the `APPROVAL_ASSIGNED` notification was never sent because that only happens on submit (`compensationService.ts:106-112`).

### Scenario E: what happens to queued notifications

Producers: `compensationService.ts:107` (`enqueueApprovalAssigned` on submit) and `approvalService.ts:58` (`enqueueCompensationDecision` on decision). Consumer: `processNotificationJobs` (`src/jobs/processNotificationJobs.ts:10-18`), which loops at most 20 times. **Nothing invokes the consumer**: `package.json` has only `dev`, `build`, `start`, `lint`, `test`, `test:watch`. In the running demo, jobs accumulate as `QUEUED` forever.

## Debugging scenarios

| Symptom | Where to look | Cause |
| --- | --- | --- |
| `next dev` or `next build` fails on any API route with a parse error near "Calls:" | `withApiHandler.ts:3` | `*/` inside `**/` ends the header comment |
| Dynamic route gets `undefined` id and returns 404 "Approval request not found" or "Admin setting not found" | `withApiHandler.ts:59` | `params` is a Promise under Next 15 and is read synchronously |
| A `POST` creating a record returns 200, not 201 | `withApiHandler.ts:63` | `jsonSuccess(result)` uses the default status 200 (`http.ts:21`) |
| 500 "Unexpected server error" with nothing in the logs | `withApiHandler.ts:69` | non-`AppError` exceptions are swallowed without `console.error` |
| 400 whose code is `VALIDATION_ERROR` vs. `BAD_REQUEST` | `withApiHandler.ts:44,50` vs `appError.ts:19-20` | schema failures and service-rule failures use different codes |
| Client fixes the one reported validation error and immediately gets a different one | `withApiHandler.ts:49` | only `issues[0]` is reported (and without its field path); fix the first problem and the next appears |
| Created data disappears after editing a file in dev | `mockStore.ts:49` | the store is module state and is lost when the module is re-evaluated or the process restarts |
| Dashboard shows an empty list instead of an error when headers are wrong | `src/hooks/useEmployees.ts:26-28` | the hook never checks `response.ok` and returns `data.data`, which is `undefined` on failures |

## Exercise ladder

1. **Junior. Goal:** fix the header comment. **Check:** `node --check` on the first six lines of the file (BOM removed) prints nothing.
2. **Junior. Goal:** predict the response for `POST /api/tasks` with body `{"title":"ab","description":"hello"}`. **Check:** 400 `VALIDATION_ERROR`; `title` needs 3 characters (`taskSchemas.ts:11`). Not run (needs zod).
3. **Mid. Goal:** return 201 for creates. **Check:** add an optional `successStatus` to `RouteConfig` (`withApiHandler.ts:23-27`) and pass it to `jsonSuccess(result, status)`; only the four `POST` creates change.
4. **Mid. Goal:** make `params` safe on Next 15+. **Check:** `await` the params before building `HandlerArgs`; the scratch test "Promise params yields undefined" now sees the key.
5. **Senior. Goal:** log unexpected errors without leaking them. **Check:** the 500 body stays generic while a server-side log line includes the error and route; `AppError` paths are unchanged.
6. **Senior. Goal:** bound and validate `limit`. **Check:** `limit` is clamped to `1..200`, non-integers are rejected or floored, and `limit=-1` no longer returns all-but-one.
