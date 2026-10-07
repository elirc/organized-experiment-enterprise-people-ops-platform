# Domain Model

```mermaid
erDiagram
  Tenant ||--o{ User : has
  Tenant ||--o{ OrgUnit : has
  Tenant ||--o{ Employee : has
  Tenant ||--o{ CompensationChange : has
  Tenant ||--o{ ApprovalRequest : has
  Tenant ||--o{ Task : has
  Tenant ||--o{ AuditLog : has
  Tenant ||--o{ AdminSetting : has
  Tenant ||--o{ NotificationJob : has

  OrgUnit ||--o{ Employee : contains
  Employee ||--o{ CompensationChange : receives
  CompensationChange ||--|| ApprovalRequest : requires
```

> **Correction (verified in `prisma/schema.prisma`):** only the `Tenant ||--o{ ...` edges and the `OrgUnit` self-relation (`parent`/`children`, `schema.prisma:102-103`) are real Prisma relations. `OrgUnit -> Employee`, `Employee -> CompensationChange` and `CompensationChange -> ApprovalRequest` are **logical links held in plain string columns** with no `@relation`: `Employee.orgUnitId` (line 119), `CompensationChange.employeeId` (line 135), and `ApprovalRequest.entityType` + `entityId` (lines 158-159, a polymorphic pointer). The database would not enforce them. `ApprovalRequest` also has no unique constraint on `(tenantId, entityType, entityId)`, so "exactly one approval per change" (`||--||`) is a convention kept by `compensationService.createCompensationDraft`, not a schema guarantee. `Employee.managerId` (line 118) is likewise an unenforced self-link that the diagram omits.

## Entity Ownership Map

- `Tenant`
  - Schema/model: `prisma/schema.prisma` (`model Tenant`)
  - Primary service owner: tenant scope is enforced by each service through `session.tenantId`.
- `User`
  - Schema/model: `prisma/schema.prisma` (`model User`)
  - Primary service owner: `src/lib/auth/session.ts` (`resolveSessionFromRequest`).
- `OrgUnit`
  - Schema/model: `prisma/schema.prisma` (`model OrgUnit`)
  - Primary service owner: `src/services/orgUnitService.ts`.
- `Employee`
  - Schema/model: `prisma/schema.prisma` (`model Employee`)
  - Primary service owner: `src/services/employeeService.ts`.
- `CompensationChange`
  - Schema/model: `prisma/schema.prisma` (`model CompensationChange`)
  - Primary service owner: `src/services/compensationService.ts`.
- `ApprovalRequest`
  - Schema/model: `prisma/schema.prisma` (`model ApprovalRequest`)
  - Primary service owner: `src/services/approvalService.ts`.
- `Task`
  - Schema/model: `prisma/schema.prisma` (`model Task`)
  - Primary service owner: `src/services/taskService.ts`.
- `AuditLog`
  - Schema/model: `prisma/schema.prisma` (`model AuditLog`)
  - Primary service owner: `src/services/auditService.ts`.
- `AdminSetting`
  - Schema/model: `prisma/schema.prisma` (`model AdminSetting`)
  - Primary service owner: `src/services/adminSettingService.ts`.
- `NotificationJob`
  - Schema/model: `prisma/schema.prisma` (`model NotificationJob`)
  - Primary service owner: `src/services/notificationService.ts`.

---

## Two definitions of the same model

The model exists twice and the two copies must be kept in step by hand:

| Concern | TypeScript (`src/types/domain.ts`) | Prisma (`prisma/schema.prisma`) |
| --- | --- | --- |
| Enums | string-literal unions, lines 8-28 | `enum` blocks, lines 15-61 |
| Timestamps | ISO strings (`createdAt: string`) | `DateTime` |
| Optional fields | `field?: T` | `field T?` |
| Uniqueness | none | `@@unique` on `User(tenantId,email)`, `OrgUnit(tenantId,code)`, `Employee(tenantId,employeeNumber)`, `Employee(tenantId,workEmail)`, `AdminSetting(tenantId,key)` |
| `ApprovalRequest.entityType` | literal `"COMPENSATION_CHANGE"` (line 96) | free `String` (line 158) |
| `NotificationJob.type` | `"APPROVAL_ASSIGNED" \| "COMP_CHANGE_APPLIED"` (line 144) | free `String` (line 219) |

Because the running app only uses the TypeScript types and the in-memory store, **none of the `@@unique` constraints are enforced today**. The services re-implement two of them (`findByEmail` in `employeeService.ts:41-44`, `findByCode` in `orgUnitService.ts:28-31`); the others are unguarded. Verified (ran): creating a second Acme employee with `employeeNumber: "A-100"` succeeds and the store then holds two `A-100` rows.

## Entities, field by field (only what is non-obvious)

**Tenant.** `slug` is `@unique` (`schema.prisma:66`) but nothing in `src/` reads it. Tenants are only ever identified by id from the `x-tenant-id` header.

**User.** `employeeId?` (`domain.ts:43`) links a login to an HR record; only `u_emp_acme -> emp_acme_2` is seeded (`mockData.ts:59`). No code reads `employeeId`, which is why "manager may only see their reports" (see `auth-and-permissions.md`, Gap 3) has nothing to build on yet.

**OrgUnit.** A tree via `parentId`. `orgUnitService.createOrgUnit` checks the parent exists in the tenant (`orgUnitService.ts:33-38`). Since org units can only be created, never re-parented, a cycle cannot be formed through the API today.

**Employee.** `status` is `ACTIVE | LEAVE | TERMINATED`. `terminatedAt` is set by the repository, not the service:

```ts
      terminatedAt:
        input.status === "TERMINATED"
          ? current.terminatedAt ?? new Date().toISOString()
          : current.terminatedAt,
```

(`src/repositories/employeeRepository.ts:88-91`.) Moving back to `ACTIVE` keeps the old `terminatedAt` (ran: the value was identical before and after re-activation). `managerId` is checked for existence only (`employeeService.ts:84-89`), so `managerId === id` is accepted (ran).

**CompensationChange.** Money is `amountCents: number` with `z.number().int().positive()` at the boundary (`compensationSchemas.ts:13`) and `Int` in Prisma (`schema.prisma:138`). A Postgres `Int` tops out at 2,147,483,647 cents, about $21.4M, which is fine for salaries and may not be for equity grants. `currency` is any three characters (`compensationSchemas.ts:14`), not an ISO-4217 list.

**ApprovalRequest.** Created alongside the draft with status `PENDING` (`approvalRepository.ts:20-34`). `decisionNotes` and `decidedAt` are written by `updateDecision` (`approvalRepository.ts:62-87`).

**Task.** `status` has four values but there is no update endpoint, so every task stays `OPEN` (`taskRepository.ts:35`). `entityType`/`entityId` are free strings up to 60 characters (`taskSchemas.ts:15-16`) and are never checked against real entities.

**AuditLog.** Append-only in practice: `auditLogRepository` exposes `append`, `listByEntity` and `listRecent` and no update or delete (`auditLogRepository.ts:20-52`). `actorUserId` is the literal `"system"` for worker events (`notificationService.ts:52`), which is not a real user id.

**AdminSetting.** One key is read by business code: `COMP_CHANGE_APPROVER_ROLE` (`compensationService.ts:47`). Its `valueJson` is untyped (`domain.ts:136`), hence the `as string | undefined` cast at `compensationService.ts:48`.

**NotificationJob.** Has `attempts` and `availableAt` for retry/backoff, but nothing ever re-queues a job, so `attempts` never exceeds 1.

## State machines (as implemented, not as intended)

### CompensationChange

```
            createCompensationDraft
                    |
                    v
                 DRAFT ----- submitCompensationChange ----> SUBMITTED
                    |                                          |
                    |  decideCompensationApproval              |  decideCompensationApproval
                    +--------------------+---------------------+
                                         v
                               APPROVED  or  REJECTED

                 APPLIED: declared (domain.ts:25, schema.prisma:40), never assigned
```

The only guard is "submit requires DRAFT" (`compensationService.ts:92-94`). The decision path does not check the change's status at all (`approvalService.ts:43-56`), which is why `DRAFT -> APPROVED` exists. Verified (ran): approving a fresh draft returns `status: "APPROVED"` and `submittedAt: undefined`. Once `APPROVED`/`REJECTED`, nothing can change it, because submit refuses non-DRAFT and the approval is no longer `PENDING`.

### ApprovalRequest

`PENDING -> APPROVED | REJECTED`, guarded by `approval.status !== "PENDING"` (`approvalService.ts:34-36`). Under concurrency in a real database, two simultaneous decisions could both pass this read-then-write check; in the single-threaded mock store each `await` boundary could in principle interleave too, though nothing in the demo triggers it.

### NotificationJob

```
QUEUED --takeNextQueued--> PROCESSING --markComplete--> COMPLETED
                               |
                               +------markFailed------> FAILED   (terminal; never re-queued)
```

`takeNextQueued` (`notificationJobRepository.ts:35-56`) is not tenant-scoped on purpose: a worker serves all tenants. It then passes `{ tenantId: nextJob.tenantId }` into the completion calls (`notificationService.ts:45`).

### Employee

No transition rules: any status can move to any status through `PATCH /api/employees/[employeeId]` (`employeeSchemas.ts:26` allows all three values). The code itself flags this: `// SENIOR NOTE: status transitions should eventually be isolated into a finite state machine.` (`employeeService.ts:91`).

## Where each invariant is enforced

| Invariant | Enforced in mock mode? | Where |
| --- | --- | --- |
| Records never cross tenants | yes | repository filters, e.g. `employeeRepository.ts:35`, `:41`, `:48`, `:76` |
| Work email unique per tenant | yes, case-sensitive | `employeeService.ts:41-44` (ran: `Employee@acme.com` was accepted next to `employee@acme.com`) |
| Employee number unique per tenant | **no** | Prisma only (`schema.prisma:126`) |
| Org-unit code unique per tenant | yes | `orgUnitService.ts:28-31` |
| Approver in tenant and has policy role | yes | `compensationService.ts:42-51` |
| Approver is not the proposer | **no** | nowhere |
| Change must be SUBMITTED before decision | **no** | nowhere |
| Only DRAFT can be submitted | yes | `compensationService.ts:92-94` |
| Approval decided once | yes | `approvalService.ts:34-36` |
| `terminatedAt` matches status | partly | set on TERMINATED, never cleared (`employeeRepository.ts:88-91`) |

## Mock store mechanics

`src/lib/db/mockStore.ts` deep-copies the seed with JSON (`const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;`, line 34) and exports one module-level `store` (line 49). `resetStore()` (lines 51-63) swaps every array for a fresh copy. Two consequences:

- Tests can mutate `store` freely as long as they call `resetStore()` in `beforeEach`, which all three store-touching tests do.
- In `next dev` the store lives as long as the server process; restarting the server, or a hot reload that re-evaluates the module, loses every write.

## Exercise ladder

1. **Junior. Goal:** find every place `APPLIED` appears. **Check:** `grep -rn APPLIED src prisma` shows only type/enum declarations and the job-type string `COMP_CHANGE_APPLIED` at `notificationService.ts:33`; no assignment.
2. **Junior. Goal:** explain why the store uses `JSON.parse(JSON.stringify(...))`. **Check:** you can say what would break in `resetStore` if `createStore` reused the `mockData` arrays directly (tests would see each other's pushes).
3. **Mid. Goal:** make re-activation clear `terminatedAt`. **Check:** change the `else` branch at `employeeRepository.ts:91` to `undefined` when `input.status === "ACTIVE"`; the scratch test that expects the old value then fails, which is what you want.
4. **Mid. Goal:** enforce employee-number uniqueness in mock mode. **Check:** add a `findByEmployeeNumber` beside `findByEmail` and call it from `createEmployee`; creating a second `A-100` in `tenant_acme` returns 409 `CONFLICT` while `tenant_globex` may still use `A-100`.
5. **Senior. Goal:** model `ApprovalRequest -> CompensationChange` so the database enforces it. **Check:** your proposal explains the trade-off between a polymorphic `entityType/entityId` pair (current, flexible, unenforced) and a nullable typed FK per workflow (enforced, one column per entity type), and adds a unique constraint so two approvals cannot exist for one change.
6. **Senior. Goal:** add the missing "SUBMITTED before decision" guard. **Check:** load the compensation before `updateDecision` (move `approvalService.ts:43-46` above line 38) and reject when `compensation.status !== "SUBMITTED"`; the scratch "DRAFT -> APPROVED" test now rejects, and no approval is left half-written.
