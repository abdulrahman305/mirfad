# Architecture Notes

## Initial direction
Use a modular TypeScript application rather than premature microservices. Keep module boundaries explicit so high-load or independently owned domains can be extracted later if justified.

## Layers
- App Router pages and layouts: presentation and navigation.
- Server-side application services: use cases and workflow orchestration.
- Domain modules: student records, timetables, attendance, assessments, communications, reporting.
- Data access: Prisma; every institution-scoped query receives trusted institution context.
- Integrations: email, optional identity providers, messaging, exports, and AI providers behind replaceable adapters.

## Current service boundaries
- `src/lib/authorization.ts` defines role permissions and operation-boundary assertions.
- `src/lib/students.ts` implements institution-scoped class creation, student search, import preview, and all-or-nothing import.
- `src/lib/student-csv.ts` parses bounded CSV input with English or Arabic headers.
- `src/lib/attendance.ts` implements full-roster attendance capture, permission-controlled corrections, audit events, and class attendance reads.
- `src/lib/prisma.ts` owns the shared Prisma client instance.

These services accept an `InstitutionContext`; the caller must obtain it from the authenticated server session and must never build it from request body, query, or browser state. The repository does not yet implement that session layer or expose authenticated routes. The services are therefore not user-accessible features yet.

## Non-negotiable boundaries
1. Browser input is untrusted.
2. Tenant scope comes from authenticated server context, not arbitrary request fields.
3. Authorization is checked at the operation boundary.
4. Sensitive changes produce audit events.
5. Provider integrations are optional and must fail safely when unconfigured.
6. Secrets are provided through environment configuration and are never committed.
7. Migrations are reviewed before execution against any existing database.

## Deployment
The app should run as a Node.js service on a supported Linux VPS behind a TLS-terminating reverse proxy. Keep deployment scripts separate from application logic. Do not assume deployment has happened just because configuration exists.
