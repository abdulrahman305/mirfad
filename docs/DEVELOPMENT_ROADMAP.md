# Development Roadmap

## Implemented foundation

- [x] Next.js App Router, TypeScript, Tailwind, PostgreSQL, Prisma, and CI workflow.
- [x] MIRFAD email/password identity with mandatory email verification, password recovery, hashed revocable sessions, and account rate limiting.
- [x] Tenant membership and role permissions resolved from verified cookie or bearer sessions.
- [x] Student and class registration, search, tenant-scoped profiles, confirmed bulk updates, and duplicate-aware CSV/XLSX import preview and import.
- [x] Full-class attendance recording, permission-gated corrections, history, absence reports, and CSV exports.
- [x] Assessment creation, bulk grade entry, correction approval, and publication checks.
- [x] Constraint-aware timetable generation, teacher availability, conflict-checked edits, and confirmed publishing.
- [x] Internal notification center and confirmed in-app message delivery.
- [x] Live operational dashboards and tenant-scoped attendance/grade reports.
- [x] Deterministic, read-only operations assistant with permission checks.
- [x] Arabic-first RTL pages for the implemented workflows.

## Current implementation gaps

- [ ] Add integration tests for authenticated API routes, tenant isolation, role enforcement, and database transaction behavior.
- [ ] Add end-to-end browser tests for primary workflows, mobile layouts, and RTL behavior.
- [ ] Validate migration adoption against a restored copy of any existing production database.
- [ ] Add XLSX field mapping and PDF/XLSX report exports.
- [ ] Implement external email, SMS, WhatsApp, or push delivery adapters and delivery tracking. Current communication sending creates in-app notifications only.
- [ ] Add parent/student-linked access, notification templates, and scheduled reporting.
- [ ] Add an AI provider adapter only when a provider and credentials are configured; the current assistant uses deterministic local rules and does not write data.
- [ ] Add and exercise operational backup, restore, monitoring, and recovery procedures for the actual deployment.

## Verification status

The repository defines CI steps for Prisma generation, TypeScript checks, unit tests, lint, and build. As of 2026-12-15, the GitHub Actions API returned no workflow runs for the default branch and the current session could not clone the repository to execute checks locally. Code presence and configured CI are not proof that those checks pass.

Existing unit tests cover authorization rules, authentication cryptography, student CSV/XLSX parsing, attendance input validation, student workflows, and timetable generation. They do not replace database-backed authorization and tenant-isolation tests.

## Release boundary

The app is an early operational foundation, not production-ready. Before deployment, inspect the actual target host and existing services, confirm the database schema and migration history, take and verify a backup, validate SMTP and HTTPS configuration, run CI and staging workflows, and prepare rollback. Do not change production DNS, services, or databases without the review and approval required by the operations guide.
