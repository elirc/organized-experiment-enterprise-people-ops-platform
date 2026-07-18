# Testing Rationale

## `auth-permissions.test.ts` — rejects EMPLOYEE role for `GET /api/employees`
Why this matters: employee directory data should not be accessible to base employee role.
Production bug class caught: accidental broadening of endpoint permissions.
What a fuller suite would add: full role matrix across all protected endpoints and policy snapshot tests.

## `validation-boundary.test.ts` — rejects invalid employee payload schema
Why this matters: malformed payloads must fail before service logic executes.
Production bug class caught: runtime failures and partial writes from bad input.
What a fuller suite would add: schema fuzzing and contract tests for each endpoint payload.

## `state-transition.test.ts` — blocks submit when compensation status is not DRAFT
Why this matters: compensation workflows must enforce strict lifecycle ordering.
Production bug class caught: out-of-order transitions causing finance workflow inconsistencies.
What a fuller suite would add: full transition matrix tests and concurrent submit race tests.

## `data-isolation.test.ts` — tenant A query does not include tenant B employees
Why this matters: cross-tenant data leakage is a top-severity SaaS incident.
Production bug class caught: missing tenant filters in repository methods.
What a fuller suite would add: automated tenant-scope assertions for every repository query and integration tests against real Postgres constraints.
