# Auth and Permissions

## Session Flow

- Session is resolved in `src/lib/auth/session.ts` by `resolveSessionFromRequest()`.
- It reads `x-user-id` and `x-tenant-id`, loads the user via `src/repositories/userRepository.ts`, and rejects forged tenant/user combinations.
- This happens before handler logic in `src/lib/api/withApiHandler.ts`.

## Role-Based Access Control

- Permission map lives in `src/lib/auth/permissions.ts`.
- `assertPermission(session, permission)` is called in `src/lib/api/withApiHandler.ts` before request body parsing and service execution.
- Routes declare required permission explicitly, e.g. `src/app/api/employees/route.ts` (`permission: "EMPLOYEE_READ"` for GET, `"EMPLOYEE_WRITE"` for POST).

## Tenant Isolation

- Tenant is attached to session in `src/lib/auth/session.ts` and passed into services as `session.tenantId`.
- Repositories enforce tenant filters for every tenant-owned query, for example:
  - `src/repositories/employeeRepository.ts` (`list`, `findById`, `findByEmail`, `update`)
  - `src/repositories/compensationRepository.ts` (`findById`, `list`, `updateStatus`)
  - `src/repositories/approvalRepository.ts` (`findById`, `findByEntity`)
- Tenant scoping comments are placed next to each filter decision.

## Platform vs Org-Level Permissions

- Platform-level config writes are restricted to `PLATFORM_ADMIN` via `ADMIN_CONFIG_WRITE` in `src/lib/auth/permissions.ts` and enforced on `src/app/api/admin/settings/[key]/route.ts`.
- Org-level workflows (employee, compensation, task operations) are role-based within the tenant and enforced through route permission declarations.

## Rejection Example

- An EMPLOYEE role calling `GET /api/employees` is rejected in `src/lib/auth/permissions.ts` via `assertPermission()` and returned as 403 by `src/lib/api/withApiHandler.ts`.

---

## Session resolution in detail

`src/lib/auth/session.ts:12-32` is the entire authentication layer:

```ts
export const resolveSessionFromRequest = async (request: Request): Promise<Session> => {
  const userId = request.headers.get("x-user-id");
  const tenantId = request.headers.get("x-tenant-id");

  if (!userId || !tenantId) {
    throw unauthorized("Missing x-user-id or x-tenant-id header");
  }

  const user = await userRepository.findById(userId);

  // This prevents a forged tenant header from hopping into another tenant's data.
  if (!user || user.tenantId !== tenantId) {
    throw unauthorized("Invalid user session for tenant");
  }
```

What this does and does not protect against:

- **It does** stop a real user from claiming another tenant. Verified (ran): `x-user-id: u_hr_acme` + `x-tenant-id: tenant_globex` rejects with status 401, code `UNAUTHORIZED`.
- **It does not** authenticate anybody. Whoever sends `x-user-id: u_admin_acme` and `x-tenant-id: tenant_acme` *is* the platform admin. There is no token, cookie or signature. This is acceptable only for a local learning build; the browser hooks even hard-code an identity (`src/lib/http/clientHeaders.ts:8-11` sends `u_hr_acme` / `tenant_acme`).
- The role in the session comes from the stored user (`session.ts:30`), never from a header, so a caller cannot raise their role without also knowing another user's id.
- `userRepository.findById` (`src/repositories/userRepository.ts:12-14`) is the one repository read without a tenant filter. That is deliberate: the tenant comparison happens one line later in `session.ts:23`.

Seeded identities you can use (from `src/lib/db/mockData.ts:28-70`):

| `x-user-id` | `x-tenant-id` | Role |
| --- | --- | --- |
| `u_admin_acme` | `tenant_acme` | `PLATFORM_ADMIN` |
| `u_hr_acme` | `tenant_acme` | `HR_MANAGER` |
| `u_mgr_acme` | `tenant_acme` | `PEOPLE_MANAGER` |
| `u_emp_acme` | `tenant_acme` | `EMPLOYEE` (linked to `emp_acme_2`) |
| `u_hr_globex` | `tenant_globex` | `HR_MANAGER` |

No seeded user has `HR_SPECIALIST`.

## The full permission matrix

Copied from `src/lib/auth/permissions.ts:26-40` and laid out per role (Y = allowed). `withApiHandler.ts:35` is the only caller of `assertPermission`; despite the header comment in `permissions.ts:3`, no service calls it.

| Permission | PLATFORM_ADMIN | HR_MANAGER | HR_SPECIALIST | PEOPLE_MANAGER | EMPLOYEE | Used by |
| --- | --- | --- | --- | --- | --- | --- |
| `EMPLOYEE_READ` | Y | Y | Y | Y | | `GET /api/employees` |
| `EMPLOYEE_WRITE` | Y | Y | Y | | | `POST /api/employees`, `PATCH /api/employees/[employeeId]` |
| `ORGUNIT_READ` | Y | Y | Y | Y | | `GET /api/org-units` |
| `ORGUNIT_WRITE` | Y | Y | | | | `POST /api/org-units` |
| `COMP_CHANGE_CREATE` | Y | Y | | Y | | `GET` and `POST /api/compensation-changes` |
| `COMP_CHANGE_SUBMIT` | Y | Y | | Y | | `POST /api/compensation-changes/[changeId]/submit` |
| `COMP_CHANGE_APPROVE` | Y | Y | | | | `POST /api/approvals/[approvalId]/decision` |
| `TASK_READ` | Y | Y | Y | Y | Y | `GET /api/tasks` |
| `TASK_WRITE` | Y | Y | Y | Y | | `POST /api/tasks` |
| `REPORT_READ` | Y | Y | Y | | | `GET /api/reports/headcount` |
| `AUDIT_READ` | Y | Y | Y | | | `GET /api/audit-logs` |
| `ADMIN_CONFIG_READ` | Y | Y | | | | `GET /api/admin/settings/[key]` |
| `ADMIN_CONFIG_WRITE` | Y | | | | | `PUT /api/admin/settings/[key]` |

Verified (ran): iterating all 13 permissions through the real `assertPermission` with an `EMPLOYEE` session lets exactly one through, `TASK_READ`.

How `assertPermission` decides (`permissions.ts:42-49`):

```ts
export const assertPermission = (session: Session, permission: Permission): void => {
  const allowed = permissionMatrix[permission];

  // SENIOR NOTE: If this map drifts from product policy, routes may silently over-authorize.
  if (!allowed.includes(session.role)) {
    throw forbidden(`Role ${session.role} is not allowed to perform ${permission}`);
  }
};
```

Because `permissionMatrix` is typed `Record<Permission, Role[]>`, adding a new member to the `Permission` union without a matrix row is a TypeScript error. That is the main protection against drift; it does not stop a wrong row.

## Three layers of authorization, and where each one lives

| Layer | Question it answers | Where |
| --- | --- | --- |
| Role (RBAC) | "May this role call this endpoint at all?" | route `permission:` key + `permissions.ts` |
| Tenant | "Does this record belong to the caller's tenant?" | every repository filter, e.g. `compensationRepository.ts:30` |
| Ownership / relationship | "Is this *my* approval / *my* task / *my* report?" | only two places: `approvalService.ts:30-32` and `taskService.ts:26-31` |

The third layer is the thinnest, and most of the findings below live there.

## Verified authorization gaps

### Gap 1: self-approval (ran)

`createCompensationDraft` (`src/services/compensationService.ts:42-51`) checks that the approver exists, is in the tenant, and holds the policy role:

```ts
    const approver = await userRepository.findById(input.assignedApproverId);
    if (!approver || approver.tenantId !== session.tenantId) {
      throw badRequest("Assigned approver is invalid for tenant");
    }

    const approverPolicy = await adminSettingRepository.findByKey(scope, "COMP_CHANGE_APPROVER_ROLE");
    const requiredRole = (approverPolicy?.valueJson.requiredRole as string | undefined) ?? "HR_MANAGER";
    if (approver.role !== requiredRole) {
      throw badRequest(`Approver must have role ${requiredRole}`);
    }
```

There is no `approver.id !== session.userId` check. `HR_MANAGER` holds `COMP_CHANGE_CREATE` (`permissions.ts:31`), so `u_hr_acme` can create a change with `assignedApproverId: "u_hr_acme"` and then approve it. The scratch test created the draft as `u_hr_acme`, confirmed `requestedByUserId === assignedApproverId`, and decided it `APPROVED` without error.

### Gap 2: wrong approver is a 400, not a 403 (ran)

```ts
    if (approval.assignedApproverId !== session.userId) {
      throw badRequest("Only the assigned approver can decide this request");
    }
```

(`src/services/approvalService.ts:30-32`.) This is an authorization failure reported as `BAD_REQUEST`/400. Clients and monitoring that count 403s will miss it. `forbidden()` already exists in `src/lib/errors/appError.ts:25-26`.

### Gap 3: compensation list is visible to every manager

`src/app/api/compensation-changes/route.ts:12-15` guards the list with `COMP_CHANGE_CREATE`, and the service returns the whole tenant (`compensationService.ts:30-32` calls `compensationRepository.list`, which filters only by tenant at `compensationRepository.ts:25`). A `PEOPLE_MANAGER` therefore reads every salary adjustment in the company, not just their reports'. Meanwhile `HR_SPECIALIST`, who can read employees and audit logs, cannot list compensation at all. There is no dedicated read permission.

### Gap 4: managers can propose changes for anyone

Same function, `compensationService.ts:37-40`: the employee only has to exist in the tenant. `Employee.managerId` exists (`src/types/domain.ts:66`) but is never compared with the caller.

### Gap 5: approvers cannot discover their queue

`approvalRepository.listForApprover` (`src/repositories/approvalRepository.ts:41-46`) is correctly scoped by tenant and approver, but nothing calls it (searched with `grep -rn listForApprover src`; only its definition matches). No route lists approvals, so an approver can only decide an approval whose id they learned from the `POST /api/compensation-changes` response.

### Gap 6: admin settings accept any key and any shape

`updateAdminSettingSchema` (`src/lib/validation/adminSettingSchemas.ts:10-12`) is `z.object({ valueJson: z.record(z.unknown()) })`, and the route passes any `[key]` through (`src/app/api/admin/settings/[key]/route.ts:17-22`). A typo creates a new setting via `upsert` (`adminSettingRepository.ts:29-39`). Setting `COMP_CHANGE_APPROVER_ROLE` to `{ "requiredRole": "NOT_A_ROLE" }` makes every future draft fail with `Approver must have role NOT_A_ROLE` (ran, by editing the seeded setting in the store). Only `PLATFORM_ADMIN` can do this, and it is audited (`adminSettingService.ts:32-37`), so it is a robustness gap rather than an escalation.

## Debugging scenarios

| Symptom | Where to look | Cause |
| --- | --- | --- |
| Every request returns 401 `Missing x-user-id or x-tenant-id header` | `session.ts:16-18` | client did not send both headers; hooks spread `demoHeaders` (`clientHeaders.ts:8-11`) so a custom `fetch` that forgets them fails |
| 401 `Invalid user session for tenant` with a valid user id | `session.ts:23` | tenant header does not match the user's stored `tenantId`, or the id is not in `mockData.ts` |
| 403 for an HR specialist on compensation | `permissions.ts:31-33` | `HR_SPECIALIST` is in none of the `COMP_CHANGE_*` rows |
| 400 `Only the assigned approver can decide this request` for an HR manager | `approvalService.ts:30-32` | caller is allowed by role but is not `assignedApproverId` |
| 400 `Approver must have role ...` on every new draft | `compensationService.ts:47-51` + `/api/admin/settings/COMP_CHANGE_APPROVER_ROLE` | tenant policy setting points at a role the chosen approver lacks |
| Globex HR can create drafts with any approver role | `compensationService.ts:48` | Globex has no `COMP_CHANGE_APPROVER_ROLE` row in `mockData.ts:182-191`, so the default `"HR_MANAGER"` applies |

## Exercise ladder

1. **Junior. Goal:** predict the status for `GET /api/reports/headcount` as `u_mgr_acme`. **Check:** 403, because `REPORT_READ` (`permissions.ts:36`) omits `PEOPLE_MANAGER`. Not run end-to-end (route needs Zod/Next); `assertPermission` itself was exercised in the scratch suite.
2. **Junior. Goal:** list which seeded users can call `PUT /api/admin/settings/[key]`. **Check:** only `u_admin_acme`.
3. **Mid. Goal:** close Gap 2. **Check:** replace `badRequest` with `forbidden` in `approvalService.ts:31`; a test calling `decideCompensationApproval` as `u_admin_acme` on an approval assigned to `u_hr_acme` now rejects with `status === 403`. (The scratch test that asserts 400 today would flip.)
4. **Mid. Goal:** close Gap 1. **Check:** add `if (approver.id === session.userId) throw badRequest(...)` (or `forbidden`) after `compensationService.ts:45`; the scratch "self-approval" case must now reject at draft creation.
5. **Senior. Goal:** design a compensation read permission that scopes managers to their reports. **Check:** your design touches `permissions.ts` (new `COMP_CHANGE_READ` row), the route (`compensation-changes/route.ts:13`), and the service (filter by employees whose `managerId` is the caller's `User.employeeId`, using `src/types/domain.ts:43` and `:66`), and explains why the filter belongs in the service rather than the repository.
6. **Senior. Goal:** replace header identity with a real session. **Check:** the only file whose signature must stay stable is `resolveSessionFromRequest` (`session.ts:12`); everything downstream receives a `Session` (`src/types/domain.ts:154-158`) and does not care where it came from.
