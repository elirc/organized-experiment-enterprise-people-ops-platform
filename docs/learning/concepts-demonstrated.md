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
