# مِرفاد | MIRFAD

**The Intelligent Operating Platform for Educational Institutions**  
منصة التشغيل الذكي للمؤسسات التعليمية.

MIRFAD is an extensible operating platform for schools and educational institutions. The project is being built in incremental, reviewable stages.

## Product principles

- Reduce the time, effort, and number of steps required for high-friction educational workflows.
- Arabic-first experience with correct right-to-left (RTL) behavior and responsive layouts.
- Institution-level data isolation and role-based authorization.
- Every person has an independent MIRFAD identity tied to a verified email address.
- Email verification is mandatory for every new account. Microsoft integration is optional and must never replace or be required for the platform identity.
- Sensitive changes require authorization, confirmation where appropriate, and an audit trail.
- Never show fabricated operational data or claim an integration is active before it is implemented and verified.

## Product areas

1. Student enrollment, profiles, imports, validation, and class assignment.
2. Timetables, constraint-aware generation, and conflict resolution.
3. Attendance, follow-up, and absence reporting.
4. Exams, grades, validation, and performance analytics.
5. Institutional communications and notification delivery tracking.
6. Operational dashboards, reports, and exports.
7. A permission-aware AI operations assistant.

## Architecture

- **Web application:** Next.js App Router, React, TypeScript, Tailwind CSS.
- **Data layer:** PostgreSQL and Prisma ORM.
- **Validation:** Zod at service boundaries.
- **Testing:** Vitest unit tests; Playwright workflows are planned.
- **Deployment target:** Linux servers behind an HTTPS reverse proxy.

The architecture is a TypeScript monolith with modular server-side services. It does not depend on a single hosting provider.

For the self-hosted Plesk setup and automatic GitHub publishing, see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Getting started

Requirements: Node.js 22+ and a local PostgreSQL database.

1. Copy `.env.example` to `.env` and set `DATABASE_URL`.
2. Install packages with `npm install`.
3. Apply the Prisma migrations with `npx prisma migrate dev`.
4. Start the application with `npm run dev`.

The migrations create the foundation tables and the initial student/class/attendance tables. If a database already contains MIRFAD data but has no Prisma migration history, do not apply the initial migration directly. Review and baseline that database first so existing tables and user data are preserved.

## Current implementation boundary

The current repository includes MIRFAD email/password identity with mandatory email verification, persistent revocable sessions, an Arabic web sign-in flow, a tenant-scoped operations dashboard, student registration, tenant-scoped profiles and history, confirmed bulk updates, CSV and bounded first-sheet XLSX import previews, class attendance with permission-gated corrections and audit events, assessment and grade entry/approval, conflict-aware timetable planning, reports and CSV exports, internal notifications, and a read-only local operations assistant. Browser sessions use HttpOnly cookies. The stable `/api/v1` contract also supports native bearer sessions for future iOS and Android clients; see [docs/API.md](docs/API.md). External email/SMS/WhatsApp messaging, PDF/XLSX report exports, parent-linked accounts, push delivery, and a generative AI provider are not implemented. The operations assistant currently uses deterministic local rules.

## Security baseline

- Do not commit secrets, credentials, private keys, or real personal data.
- Keep local environment files out of Git except safe `.env.example` templates.
- Derive institution scope from a verified server session, not request fields or browser state.
- Deny access by default and check permissions on every protected server operation.
- Record sensitive changes in an append-only audit history.
- Keep external identity integrations optional.
- Do not deploy or modify production infrastructure without explicit approval.

## Project status

**Early operational foundation — not production ready.** Email delivery requires SMTP configuration, and the additive database migrations must be applied to a reviewed PostgreSQL environment. The GitHub Actions workflow runs type checks, tests, lint, and a production build for pushes and pull requests; the current change is awaiting its first Linux CI result. See [docs/API.md](docs/API.md) for the current mobile API contract.

## Contributions

Contributions, reviews, issue reports, and ideas are welcome. Do not submit secrets, personal data, or production database exports in issues or pull requests.

## License

No open-source license has been added yet. Public visibility does not by itself grant permission to reuse, modify, or distribute the source code.
