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
