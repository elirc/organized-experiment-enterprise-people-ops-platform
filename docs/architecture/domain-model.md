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
