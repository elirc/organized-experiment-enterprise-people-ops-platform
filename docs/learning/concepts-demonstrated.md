# Concepts Demonstrated

## Service Layer
Where to look: `src/services/employeeService.ts` — `createEmployee()` coordinates repository checks and audit event logging.
Also see: `src/services/approvalService.ts` for multi-entity workflow orchestration.
Risk if wrong: Business rules leak into routes, become duplicated, and drift across endpoints.

## Repository Pattern
Where to look: `src/repositories/employeeRepository.ts` — `list/findById/create/update` are tenant-scoped data boundary methods.
Also see: `src/repositories/approvalRepository.ts` for workflow-centric query helpers.
Risk if wrong: Data access logic scatters and tenant isolation is inconsistently enforced.

## Zod Validation Boundary
Where to look: `src/lib/validation/employeeSchemas.ts` — `createEmployeeSchema` and `updateEmployeeSchema` define request contracts.
Also see: `src/lib/api/withApiHandler.ts` where `schema.safeParse()` gates service execution.
Risk if wrong: Malformed payloads enter business logic and cause runtime or integrity failures.

## Auth/Session Flow
Where to look: `src/lib/auth/session.ts` — `resolveSessionFromRequest()` verifies user/tenant header pairing.
Also see: `src/lib/api/withApiHandler.ts` for ordering of auth and downstream work.
Risk if wrong: Forged headers can impersonate users or cross tenant boundaries.

## Role-Based Access Control
Where to look: `src/lib/auth/permissions.ts` — `permissionMatrix` + `assertPermission()`.
Also see: route declarations like `src/app/api/tasks/route.ts` where required permission is explicit.
Risk if wrong: Sensitive HR operations become accessible to unauthorized roles.

## State Transition Guarding
Where to look: `src/services/compensationService.ts` — `submitCompensationChange()` blocks non-DRAFT submission.
Also see: `src/services/approvalService.ts` for pending-only approval decisions.
Risk if wrong: Workflow state corruption (double submit/approve/reject) with financial impact.

## Audit Logging
Where to look: `src/services/auditService.ts` — `log()` writes append-only audit events.
Also see: `src/repositories/auditLogRepository.ts` for tenant-scoped event reads.
Risk if wrong: Weak incident investigation and compliance gaps.

## Background Job Design
Where to look: `src/services/notificationService.ts` — `enqueue*` producers and `processNextJob()` consumer.
Also see: `src/repositories/notificationJobRepository.ts` for queue state persistence.
Risk if wrong: Duplicate sends, dropped notifications, or invisible failures.

## Multi-Tenancy Isolation
Where to look: `src/repositories/employeeRepository.ts` — every query has explicit `tenantId` filter.
Also see: `src/lib/auth/session.ts` where tenant identity is attached to session.
Risk if wrong: Cross-tenant data leakage, the highest-severity SaaS security class.

## Thin Route / Thick Service Boundary
Where to look: `src/app/api/approvals/[approvalId]/decision/route.ts` — route delegates to service after common guards.
Also see: `src/services/approvalService.ts` for the actual decision logic.
Risk if wrong: Route handlers become untestable and business logic becomes duplicated.

---

# The same concepts, shown in the code

Each section quotes the real code (copied exactly; files start with a BOM that is not shown), explains what the snippet teaches, names where the concept is *weaker* than the summary above suggests, and ends with a Goal/Check exercise. *(ran)* means the check was executed with `node --experimental-strip-types --test` against the real source via a scratch import hook; nothing in the repo was changed.

## 1. The boundary as a higher-order function

`src/app/api/employees/route.ts:12-21`:

```ts
export const GET = withApiHandler({
  permission: "EMPLOYEE_READ",
  handler: async ({ session }) => employeeService.listEmployees(session),
});

export const POST = withApiHandler({
  permission: "EMPLOYEE_WRITE",
  schema: createEmployeeSchema,
  handler: async ({ session, body }) => employeeService.createEmployee(session, body),
});
```

The route is configuration, not code: a permission name, an optional schema, and a one-line delegation. `withApiHandler` (`src/lib/api/withApiHandler.ts:29-72`) closes over that config and returns the `(request, routeContext) => Response` function Next.js expects. The benefit is that "did we forget auth on this route?" becomes impossible to get wrong silently: `permission` is a required key in `RouteConfig` (line 24).

Weaker than it looks: `body` is typed by the generic `TBody`, which is never tied to the schema. `schema?: ZodTypeAny` (line 25) plus `body = parsed.data as TBody` (line 53) means a route could declare one schema and have its handler assume a different shape without a type error. `z.infer<typeof schema>` would close that gap.

**Goal:** explain why `audit-logs/route.ts` needs no `schema`. **Check:** it is a `GET` that reads only the query string (`audit-logs/route.ts:14`); `withApiHandler` reads a body only when `config.schema` is set (line 39).

## 2. Discriminated success/failure envelope

`src/lib/http/http.ts:8-19`:

```ts
export interface ApiSuccess<T> {
  ok: true;
  data: T;
}

export interface ApiFailure {
  ok: false;
  error: {
    code: string;
    message: string;
  };
}
```

`ok` is a literal-typed discriminant, so a client can write `if (payload.ok) { payload.data } else { payload.error.code }` with full narrowing. The `satisfies` keyword at lines 22 and 29 checks the object literal against the interface without widening its type.

Weaker than it looks: the hooks ignore the discriminant. `useEmployees.ts:27` casts to `{ ok: boolean; data: EmployeeView[] }`, losing the union, and returns `data.data` even when `ok` is false.

**Goal:** list the HTTP statuses `withApiHandler` can produce. **Check:** 200, 400, 401, 403, 404, 409, 500. *(ran)* 200/400/401/403/500 were observed in the boundary suite; 404 and 409 come from `notFound`/`conflict` in services.

## 3. Typed errors that carry their HTTP status

`src/lib/errors/appError.ts:8-17`:

```ts
export class AppError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.code = code;
    this.status = status;
  }
}
```

Services throw domain-flavored errors (`conflict("Employee work email already exists in this tenant")`) without importing anything HTTP-specific beyond a status number, and the single `catch` in `withApiHandler.ts:64-70` translates them. Anything that is not an `AppError` becomes a generic 500, so internal messages never leak.

Weaker than it looks: the 500 path also never logs, so the same design that hides internals from clients hides them from operators.

**Goal:** decide what an authorization failure inside a service should throw. **Check:** `forbidden(...)`; the one service authorization check (`approvalService.ts:31`) uses `badRequest` instead, which *(ran)* yields status 400.

## 4. Tenant scope as a parameter, not ambient state

Every repository method takes `scope: TenantScope` (`src/types/domain.ts:160-162`) as its first argument, e.g. `compensationRepository.ts:28-31`:

```ts
  async findById(scope: TenantScope, id: string): Promise<CompensationChange | undefined> {
    // Tenant scoping decision: prevents direct-id reads across tenants.
    return store.compensationChanges.find((item) => item.id === id && item.tenantId === scope.tenantId);
  },
```

Passing scope explicitly makes a missing tenant filter visible in code review: a method without a `scope` parameter stands out. The exceptions are deliberate and few: `userRepository.findById` (used by the session resolver, which compares tenants itself) and `notificationJobRepository.takeNextQueued` (a worker serving every tenant).

Weaker than it looks: `findByTenantAndRole` (`userRepository.ts:16-19`) takes a raw `tenantId: string` instead of a `TenantScope`, and is never called.

**Goal:** prove the isolation property for employees. **Check:** `src/tests/data-isolation.test.ts:20-24` asserts no Globex employee appears in an Acme list (not run: needs vitest). The equivalent property for compensation, approvals and settings is untested.

## 5. Row-level filtering on top of RBAC

RBAC answers "may this role call `GET /api/tasks`?" (`TASK_READ`). Row-level filtering answers "which rows?" and lives in the service (`taskService.ts:26-31`, quoted in `flow-traces.md`). *(ran)* `EMPLOYEE` sees 0 of the 1 seeded task; HR and the people manager see 1.

**Goal:** find every other place a role changes *which rows* are returned. **Check:** there are none; employees, compensation, org units, reports and audit logs return the whole tenant to every permitted role.

## 6. Guarded state transitions

`src/services/compensationService.ts:91-94`:

```ts
    // SENIOR NOTE: Workflow integrity depends on blocking transitions that skip required states.
    if (change.status !== "DRAFT") {
      throw badRequest(`Only DRAFT changes can be submitted; current status is ${change.status}`);
    }
```

The check reads the current state, compares it with the only legal source state, and fails loudly with the actual state in the message (useful for support).

Weaker than it looks: the comment states the principle that the decision path violates. `approvalService.ts` never checks that the change is `SUBMITTED`, so `DRAFT -> APPROVED` skips a required state *(ran)*.

**Goal:** write the transition table as data. **Check:** a `Record<CompensationChangeStatus, CompensationChangeStatus[]>` with `DRAFT: ["SUBMITTED"]`, `SUBMITTED: ["APPROVED", "REJECTED"]`, `APPROVED: ["APPLIED"]`, `REJECTED: []`, `APPLIED: []`, and a single `assertTransition(from, to)` used by both services.

## 7. Policy from configuration

`compensationService.ts:47-51` reads the required approver role from a tenant setting and falls back to `"HR_MANAGER"`. This is how per-tenant policy enters business rules without code changes.

Weaker than it looks: the value is untyped JSON (`domain.ts:136`) cast with `as string | undefined`. *(ran)* setting it to a non-role blocks all drafts.

**Goal:** make the setting type-safe. **Check:** a per-key schema registry (the file's own note at `adminSettingSchemas.ts:14` suggests this) rejects `{ requiredRole: "NOT_A_ROLE" }` at `PUT` time with 400.

## 8. Append-only audit trail

`auditService.log` (`src/services/auditService.ts:19-30`) is the single write path; the repository has no update/delete. Every state-changing service method calls it: employee create/update, org-unit create, draft create, submit, decision, task create, setting update, job completion (9 distinct `action` strings; `grep -rn 'action: "' src/services` lists them).

Weaker than it looks: audit writes happen after the state change and are not transactional with it; nothing is logged for denied requests (403s never reach a service), which the file's own pitfall note warns about (`auditService.ts:5`).

**Goal:** find an audit entry that cannot answer "what changed?". **Check:** `ADMIN_SETTING_UPDATED` records only `{ key }` (`adminSettingService.ts:36`), not the old or new value.

## 9. Outbox-style background jobs

Producers write a job row (`notificationJobRepository.enqueue`, lines 19-33) instead of calling a provider inline; a worker claims and completes it. This is the shape that lets you retry and scale delivery separately from the request.

Weaker than it looks: no retry, no backoff, a failure stops the batch, and nothing runs the worker (see `flow-traces.md`).

**Goal:** explain why `attempts` exists. **Check:** it is incremented on claim (`notificationJobRepository.ts:51`) so a retry policy can cap attempts; *(ran)* it never exceeds 1 today because failed jobs are never re-queued.

## 10. React Query for server state

`src/components/QueryProvider.tsx:14-24` creates one `QueryClient` per mounted provider via `useState(() => new QueryClient(...))` with `staleTime: 30_000` and `retry: 1`. `useCreateEmployee.ts:45-47` invalidates `["employees"]` after a create, so the list refetches.

Weaker than it looks: the create mutation does not invalidate `["report", "headcount"]`, so the headcount card keeps its old number after adding an employee until something triggers a refetch (and with `staleTime: 30_000`, focus/mount refetches are skipped for 30 seconds).

**Goal:** fix the stale headcount. **Check:** also invalidate `["report", "headcount"]` in `onSuccess`. Not run: needs React.
