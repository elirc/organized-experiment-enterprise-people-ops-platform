# Build Journal

## Stage 1
Built project boundaries: route -> auth/permission/validation guard -> service -> repository.
Decision: keep route handlers thin (`src/app/api/**/route.ts`).
Why: easier security review and lower duplication.

## Stage 2
Built stack scaffold with Next.js + TypeScript + Tailwind + React Query, plus Prisma schema.
Decision: keep learning mode in-memory (`src/lib/db/mockStore.ts`) while preserving production schema (`prisma/schema.prisma`).
Why: no setup burden while still teaching production modeling.

## Stage 3
Built domain model and multi-tenant entities in `prisma/schema.prisma` and `src/types/domain.ts`.
Decision: include first-class multi-tenancy now.
Why: this product is realistically SaaS and tenant isolation is a core backend skill.

## Stage 4
Built auth and RBAC (`src/lib/auth/session.ts`, `src/lib/auth/permissions.ts`) and API boundary utility (`src/lib/api/withApiHandler.ts`).
Decision: centralized permissions instead of per-route ad hoc checks.
Why: prevents policy drift and simplifies audits.

## Stage 5
Built core domains: employee/org CRUD, compensation workflow, approvals, tasks, reporting, audit logs, admin settings.
Decision: enforce tenant scoping in repositories and workflow guards in services.
Why: avoids data leaks and invalid transitions.

## Stage 6
Built async notification queue + worker (`src/services/notificationService.ts`, `src/jobs/processNotificationJobs.ts`) and focused tests.
Decision: include async boundary now, even in mock mode.
Why: async reliability issues are common in production CRUD systems.

## Major Decisions

### Decision: REST vs tRPC vs GraphQL
Why it matters: API shape controls auth reviewability and future integrations.
Options:
- REST: explicit contracts, language-agnostic integrations, more boilerplate.
- tRPC: great TS DX, weaker non-TS interoperability.
- GraphQL: flexible querying, higher auth/resolver complexity.
Choice: REST.
Why chosen: explicit endpoint-level contracts fit enterprise CRUD governance.
Junior/Mid/Senior lens:
- Junior notices straightforward route structure.
- Mid notices cleaner endpoint policy tests.
- Senior notices better cross-team integration longevity.

### Decision: Prisma in routes vs service/repository layering
Why it matters: decides long-term maintainability and security consistency.
Options:
- Direct Prisma in routes: fast start, poor separation.
- Service+repository layering: clearer boundaries, more files.
- Heavy DDD entities: rich modeling, higher team complexity.
Choice: service+repository layering.
Why chosen: best maintainability and teachable backend architecture.
Junior/Mid/Senior lens:
- Junior learns where logic belongs.
- Mid traces behavior across layers.
- Senior focuses on auditability and change safety.

### Decision: Single-tenant now vs tenant-ready vs first-class multi-tenant
Why it matters: cross-tenant leaks are high-severity incidents.
Options:
- Single-tenant: simple now, painful migration later.
- Tenant-ready abstraction only: partial prep, untested isolation.
- First-class multi-tenant: more discipline required, safer architecture.
Choice: first-class multi-tenant.
Why chosen: realistic for enterprise HR SaaS and best for backend upskilling.
Junior/Mid/Senior lens:
- Junior learns every query needs tenant scope.
- Mid notices repository boundary is right place for it.
- Senior worries about one missing filter becoming a breach.

## PR Slices

### Slice 1 — Foundation
Purpose: establish schema, domain types, auth boundary, and validation.
Novel files: `prisma/schema.prisma`, `src/lib/api/withApiHandler.ts`, `src/lib/auth/session.ts`, `src/lib/auth/permissions.ts`, `src/lib/validation/*.ts`.
Reviewer checks:
- `withApiHandler`: auth -> permission -> validation order.
- `session.ts`: tenant/user pairing verification.
- `permissions.ts`: matrix alignment with product policy.
Junior miss: approving scattered role checks.

### Slice 2 — People + Org CRUD
Purpose: implement employee/org read-write flows.
Novel files: `src/services/employeeService.ts`, `src/services/orgUnitService.ts`, `src/repositories/employeeRepository.ts`, `src/repositories/orgUnitRepository.ts`, `src/app/api/employees/*`, `src/app/api/org-units/route.ts`.
Reviewer checks:
- Tenant filter coverage in repositories.
- Referential checks in service methods.
Junior miss: approving ID lookup without tenant filter.

### Slice 3 — Compensation + Approval Workflow
Purpose: add state transitions and decision pipeline.
Novel files: `src/services/compensationService.ts`, `src/services/approvalService.ts`, `src/repositories/compensationRepository.ts`, `src/repositories/approvalRepository.ts`, compensation/approval routes.
Reviewer checks:
- DRAFT-only submit guard.
- Assigned approver ownership + pending-only decision.
Junior miss: approving transition logic without invariant checks.

### Slice 4 — Operations Modules
Purpose: tasks, reports, audit feed, admin settings.
Novel files: `src/services/taskService.ts`, `src/services/reportingService.ts`, `src/services/auditService.ts`, `src/services/adminSettingService.ts`, related routes.
Reviewer checks:
- Employee task visibility restrictions.
- ACTIVE-only headcount logic.
- Strict admin config write role.
Junior miss: approving admin writes without audit trail.

### Slice 5 — Async + Tests + UI
Purpose: async notifications, lean dashboard, and required regression tests.
Novel files: `src/services/notificationService.ts`, `src/repositories/notificationJobRepository.ts`, `src/jobs/processNotificationJobs.ts`, `src/tests/*.test.ts`, `src/components/Dashboard.tsx`.
Reviewer checks:
- Queue claim semantics.
- Required auth/validation/state/isolation tests.
Junior miss: not flagging race-condition risk in queue claim code.
