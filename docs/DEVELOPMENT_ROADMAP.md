# Development Roadmap

## Phase 0 — Foundation
- [x] Define product principles and initial architecture.
- [x] Establish Next.js, TypeScript, Tailwind, and Prisma scaffold.
- [ ] Install dependencies and validate build/type checks.
- [ ] Add automated CI checks.

## Phase 1 — Identity and institutions
- [ ] Registration with mandatory email verification.
- [ ] Secure sign-in, session lifecycle, password reset, and rate limits.
- [ ] Institution creation and membership.
- [ ] Server-side tenant isolation and role/permission checks.
- [ ] Security and authorization tests.

## Phase 2 — Core operational workflows
- [ ] Student records and bulk import.
- [ ] Class and academic structure management.
- [ ] Attendance capture and follow-up.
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
