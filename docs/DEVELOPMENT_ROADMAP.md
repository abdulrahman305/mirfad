# Development Roadmap

## Phase 0 — Foundation
- [x] Define product principles and initial architecture.
- [x] Establish Next.js, TypeScript, Tailwind, and Prisma scaffold.
- [x] Add baseline and additive PostgreSQL migrations for the initial schema and student/class/attendance models.
- [ ] Install dependencies and validate build/type checks in CI.
- [x] Add CI steps for type checking, unit tests, lint, and build.

## Phase 1 — Identity and institutions
- [ ] Registration with mandatory email verification.
- [ ] Secure sign-in, session lifecycle, password reset, and rate limits.
- [ ] Institution creation and membership workflows.
- [x] Define role-to-operation permission checks for institution-scoped services.
- [ ] Resolve trusted user and institution context from a verified server session.
- [ ] Security and authorization tests for authenticated routes and tenant isolation.

## Phase 2 — Core operational workflows
- [x] Add initial Student, ClassGroup, and AttendanceRecord data models.
- [x] Add permission-checked class creation and student search services.
- [x] Add student CSV parsing, duplicate-aware import preview, and transactional bulk import services.
- [x] Add a tenant-scoped bulk attendance service with full-roster validation, correction permissions, and audit events.
- [ ] Connect student and attendance services to authenticated API routes and Arabic-first interfaces.
- [ ] Support XLSX import, field mapping, and bulk student updates.
- [ ] Add class and academic structure management interface.
- [ ] Add attendance history, repeated absence detection, notifications, and reports.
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
Authentication/session handling, verified email delivery, authenticated routes, and operational interfaces are not implemented. Do not deploy this foundation until database migration adoption has been reviewed, Prisma schema validation and CI pass, and authenticated workflow and tenant-isolation tests are added.
