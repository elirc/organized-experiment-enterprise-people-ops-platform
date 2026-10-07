# Load-Bearing Files

## src/lib/api/withApiHandler.ts
- What it does: Unified API boundary for auth, RBAC, validation, and error response normalization.
- What calls it: `src/app/api/**/route.ts` files.
- What it calls: `src/lib/auth/session.ts`, `src/lib/auth/permissions.ts`, Zod schemas, route handlers.
- What would break or become insecure if wrong: Endpoints may skip auth/validation and leak data.
- What a junior engineer would likely miswrite here: Body parsing before permission checks or inconsistent error contracts.

## src/lib/auth/permissions.ts
- What it does: Canonical permission-to-role policy map and guard function.
- What calls it: `src/lib/api/withApiHandler.ts`.
- What it calls: `src/lib/errors/appError.ts`.
- What would break or become insecure if wrong: Overly permissive access across sensitive HR domains.
- What a junior engineer would likely miswrite here: Duplicating role checks in routes and drifting policies.

## src/repositories/employeeRepository.ts
- What it does: Tenant-scoped employee data access.
- What calls it: `src/services/employeeService.ts`, `src/services/reportingService.ts`.
- What it calls: `src/lib/db/mockStore.ts`, `src/lib/utils/id.ts`.
- What would break or become insecure if wrong: Cross-tenant employee exposure or wrong updates.
- What a junior engineer would likely miswrite here: Looking up by employee ID without tenant filter.

## src/services/compensationService.ts
- What it does: Creates compensation drafts and enforces DRAFT-only submission workflow.
- What calls it: `src/app/api/compensation-changes/route.ts`, `src/app/api/compensation-changes/[changeId]/submit/route.ts`.
- What it calls: compensation/approval/admin-setting repos plus audit and notification services.
- What would break or become insecure if wrong: Invalid compensation state transitions and policy bypass.
- What a junior engineer would likely miswrite here: Letting submit happen from APPROVED/REJECTED states.

## src/services/approvalService.ts
- What it does: Applies approval decisions and cascades compensation state changes.
- What calls it: `src/app/api/approvals/[approvalId]/decision/route.ts`.
- What it calls: `src/repositories/approvalRepository.ts`, `src/repositories/compensationRepository.ts`, `src/services/notificationService.ts`.
- What would break or become insecure if wrong: Unauthorized users could approve requests; inconsistent workflow state.
- What a junior engineer would likely miswrite here: Skipping assigned-approver ownership check.

## src/repositories/notificationJobRepository.ts
- What it does: Queue persistence + job claim and completion transitions.
- What calls it: `src/services/notificationService.ts`.
- What it calls: `src/lib/db/mockStore.ts`, `src/lib/utils/id.ts`.
- What would break or become insecure if wrong: Duplicate processing or lost async events.
- What a junior engineer would likely miswrite here: Forgetting atomic claim semantics during dequeue.

## src/services/adminSettingService.ts
- What it does: Tenant-scoped admin config read/update with audit trail.
- What calls it: `src/app/api/admin/settings/[key]/route.ts`.
- What it calls: `src/repositories/adminSettingRepository.ts`, `src/services/auditService.ts`.
- What would break or become insecure if wrong: Policy misconfiguration or untraceable config drift.
- What a junior engineer would likely miswrite here: Writing settings without auditing actor and key.

## src/services/reportingService.ts
- What it does: Headcount aggregation across employee/org-unit data.
- What calls it: `src/app/api/reports/headcount/route.ts`.
- What it calls: `src/repositories/employeeRepository.ts`, `src/repositories/orgUnitRepository.ts`.
- What would break or become insecure if wrong: Operational reporting becomes inaccurate.
- What a junior engineer would likely miswrite here: Counting all employees regardless of status.

---

## Additional load-bearing files (added in review)

### src/lib/auth/session.ts
- What it does: Turns two headers into a trusted `Session` (lines 12-32).
- What calls it: `src/lib/api/withApiHandler.ts:34` only.
- What it calls: `src/repositories/userRepository.ts:12-14`, `src/lib/errors/appError.ts:22-23`.
- What would break or become insecure if wrong: Dropping the line-23 tenant comparison would let any user act in any tenant by changing one header.
- What a junior engineer would likely miswrite here: Copying `role` from a header instead of from the stored user (line 30).

### src/lib/db/mockStore.ts
- What it does: Holds every record in one module-level object (line 49) and resets it for tests (lines 51-63).
- What calls it: all nine repositories (`import { store }`), plus three of the four tests.
- What it calls: `src/lib/db/mockData.ts` seed arrays.
- What would break if wrong: If `createStore` stopped cloning (line 34), `resetStore` would hand back arrays that earlier tests had already pushed into, and tests would depend on order.
- What a junior engineer would likely miswrite here: Adding a new entity array to `MockStore` (lines 21-32) and `createStore` but forgetting it in `resetStore`, so it leaks between tests.

### src/services/notificationService.ts
- What it does: Producer methods (lines 14-37) and the single-job consumer (39-67).
- What calls it: `compensationService.ts:107`, `approvalService.ts:58`, `src/jobs/processNotificationJobs.ts:13`.
- What it calls: `notificationJobRepository`, `auditService`.
- What would break if wrong: Returning `processed: false` from the failure branch (line 65) already stops the batch on the first error (verified by running).
- What a junior engineer would likely miswrite here: Marking a job complete before the side effect happens; today there is no side effect at all (line 48 comment), so `markComplete` is the first thing it does.

## Status of each load-bearing file today

| File | Parses? | Directly exercised in review | Open finding |
| --- | --- | --- | --- |
| `src/lib/api/withApiHandler.ts` | **no** (line 3 comment) | yes, with in-memory comment patch | syntax error; `params` not awaited (line 59); 500s not logged (line 69) |
| `src/lib/auth/permissions.ts` | yes | yes | none in the mechanism; policy gaps in `auth-and-permissions.md` |
| `src/lib/auth/session.ts` | yes | yes | header identity is not authentication (by design for the demo) |
| `src/repositories/employeeRepository.ts` | yes | yes | `terminatedAt` never cleared (88-91); case-sensitive email (48) |
| `src/services/compensationService.ts` | yes | yes | no self-approval guard (42-51); list visible to all managers (30-32) |
| `src/services/approvalService.ts` | yes | yes | no SUBMITTED guard (43-56); 400 instead of 403 (31) |
| `src/repositories/notificationJobRepository.ts` | yes | yes | in-memory claim only (47) |
| `src/services/adminSettingService.ts` | yes | indirectly (setting edited in store) | untyped values; audit omits old/new value (36) |
| `src/services/reportingService.ts` | yes | yes | no roll-up through the org tree |

"Parses" was checked with Node 22's TypeScript stripper: a scratch script imported all 29 dependency-free modules (every service, repository, `lib/auth`, `lib/db` except `prisma.ts`, `lib/errors`, `lib/http`, `lib/utils`, `types`, `jobs`) and all 29 loaded. `withApiHandler.ts` was checked separately and fails. Files needing `zod`, `next`, `react` or `@prisma/client` at runtime were not loaded. No TypeScript type-check (`tsc`) was run (needs deps).

## Exercise ladder

1. **Junior. Goal:** for each file above, name the single line you would review first in a PR. **Check:** compare with the "Open finding" column; for `session.ts` the answer is line 23.
2. **Mid. Goal:** pick the file whose bug has the widest blast radius. **Check:** `withApiHandler.ts`; it is imported by all 10 routes, so its parse error disables the whole API.
3. **Senior. Goal:** propose one change that would have caught most of these before merge. **Check:** a CI step that runs `tsc --noEmit` plus a route-import smoke test; argue which findings it catches (parse error yes; DRAFT approval no, which needs a behavior test).
