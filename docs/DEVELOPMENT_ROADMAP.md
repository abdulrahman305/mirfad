# Development Roadmap

## Phase 0 — Foundation
- [x] Define product principles and initial architecture.
- [x] Establish Next.js, TypeScript, Tailwind, and Prisma scaffold.
- [ ] Install dependencies and validate build/type checks.
- [x] Add CI steps for type checking, unit tests, lint, and build (results still need to pass).

## Phase 1 — Identity and institutions
- [ ] Registration with mandatory email verification.
- [ ] Secure sign-in, session lifecycle, password reset, and rate limits.
- [ ] Institution creation and membership.
- [x] Define role-to-operation permission checks for institution-scoped services.
- [ ] Resolve trusted user and institution context from a verified server session.
- [ ] Security and authorization tests for authenticated routes and tenant isolation.

## Phase 2 — Core operational workflows
- [x] Add initial Student, ClassGroup, and AttendanceRecord data models with an additive migration.
- [x] Add a tenant-scoped bulk attendance service with complete-roster validation, correction permissions, and audit events.
- [ ] Student registration, profiles, bulk import, and class assignment workflows.
- [ ] Class and academic structure management endpoints and interface.
- [ ] Attendance capture interface, authenticated endpoints, history, and reports.
- [ ] Timetable generation and conflict handling.
- [ ] Exams and controlled grade entry.

## Phase 3 — Communication and insight
- [ ] Notification center and templates.
- [ ] Delivery tracking through configured providers.
- [ ] Reports and exports.
- [ ] Operational dashboards based on real data.

## Phase 4 — Assisted operations
- [ ] AI provider abstraction.
- [ ] Permission-aware read and draft workflows.
- [ ] Explicit confirmations for sensitive actions.
- [ ] Auditing and evaluation of assistant outputs.

## Definition of done
A feature is complete only when its server-side authorization, validation, error states, tests, and documentation are implemented. Mock data must be clearly labeled and must never be presented as live institutional data.

## Current release boundary
The repository still has no authentication/session implementation and no configured email provider. Attendance functions are backend services only; no unauthenticated route or demo data is exposed. Do not deploy this foundation until Prisma schema validation, migration review, CI, and authenticated workflow tests pass.
