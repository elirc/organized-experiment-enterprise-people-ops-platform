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
