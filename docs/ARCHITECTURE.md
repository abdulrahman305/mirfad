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
- `src/lib/grades.ts` implements institution-scoped assessment creation, bounded bulk entry, correction approval, and publish gating.
- `src/lib/timetable-engine.ts` is a pure bounded constraint solver; `src/lib/timetable.ts` validates institutional membership, persists drafts, prevents manual collisions, and audits publication.
- `src/lib/reports.ts` derives attendance and grade reports from tenant data and escapes spreadsheet formula values in CSV exports.
- `src/lib/communications.ts` stores internal drafts and sends only into MIRFAD notifications; external delivery adapters are not enabled.
- `src/lib/operations-agent.ts` defines a replaceable provider interface and a deterministic read-only local implementation.
- `src/lib/student-xlsx.ts` reads only bounded OOXML worksheet parts and rejects formula cells before reusing the existing student validator.
- `src/lib/prisma.ts` owns the shared Prisma client instance.
- `src/lib/auth.ts` issues and revokes hashed sessions, enforces verified accounts, and resolves institution membership for cookie or bearer credentials.
- `src/app/api` exposes versioned identity, student, class, import, and attendance endpoints; see [API v1](API.md).

These services accept an `InstitutionContext`; API handlers derive it from a verified cookie session or bearer token through `src/lib/auth.ts`. Request body, query parameters, and browser state never establish user identity or role. API v1 rewrites preserve a stable public prefix while the underlying App Router handlers remain unchanged. The native API uses the same session records and permission checks as the web client.

## Non-negotiable boundaries
1. Browser input is untrusted.
2. Tenant scope comes from authenticated server context, not arbitrary request fields.
3. Authorization is checked at the operation boundary.
4. Sensitive changes produce audit events.
5. Provider integrations are optional and must fail safely when unconfigured.
6. Secrets are provided through environment configuration and are never committed.
7. Migrations are reviewed before execution against any existing database.
8. Grade updates require confirmation; corrections require the approval permission, and publication requires a complete roster.
9. Timetable generation is bounded, returns conflict reasons when no solution is found, and never publishes without confirmation.
10. Communication delivery currently means an in-app notification only. No external message is sent by the application.
11. The local operations assistant reads only data covered by the task's permission checks and never changes records.

## Deployment
The app should run as a Node.js service on a supported Linux VPS behind a TLS-terminating reverse proxy. Keep deployment scripts separate from application logic. Do not assume deployment has happened just because configuration exists.
