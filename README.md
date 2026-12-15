# مِرفاد | MIRFAD

**The Intelligent Operating Platform for Educational Institutions**  
منصة التشغيل الذكي للمؤسسات التعليمية.

MIRFAD is an open, extensible project for building a modern operating platform for schools and educational institutions. It is designed to make complex day-to-day workflows simpler, faster, and more reliable.

## Product principles

- Reduce the time, effort, and number of steps required for high-friction educational workflows.
- Arabic-first experience with correct right-to-left (RTL) behavior and responsive layouts.
- Institution-level data isolation and role-based authorization.
- Every person has an independent MIRFAD identity tied to a verified email address.
- Email verification is mandatory for every new account. Microsoft integration is optional and must never replace or be required for the platform identity.
- Sensitive operations require explicit authorization, confirmation, and an audit trail.
- Never show fabricated operational data or claim an integration is active before it is implemented and verified.
- Keep the platform adaptable to institutions of different sizes, structures, and operating models.

## Planned product areas

1. Student enrollment, profiles, imports, validation, and class assignment.
2. Timetables, constraint-aware generation, and conflict resolution.
3. Attendance, follow-up, and absence reporting.
4. Exams, grades, validation, and performance analytics.
5. Institutional communications and notification delivery tracking.
6. Operational dashboards, reports, and exports.
7. A permission-aware AI operations assistant.

## Architecture

The initial implementation uses a TypeScript monolith with clear module boundaries:

- **Web application:** Next.js App Router, React, TypeScript, Tailwind CSS.
- **Data layer:** PostgreSQL and Prisma ORM.
- **Validation:** Zod at trust boundaries.
- **Testing:** Vitest for unit/integration tests and Playwright for browser workflows.
- **Deployment target:** Linux servers, including AlmaLinux 9, behind an HTTPS reverse proxy.

The architecture is designed to be portable and not dependent on a single hosting provider.

## Getting started

The application scaffold is being built incrementally. Setup commands and required environment variables will be documented once the corresponding runtime configuration is committed.

## Security baseline

- Do not commit secrets, credentials, private keys, or real personal data.
- Keep `.env*` files out of Git except for safe `.env.example` templates.
- Enforce tenant scope in the server-side data access layer; never rely on client filters.
- Deny access by default and check permissions on every protected server operation.
- Record sensitive changes in an append-only audit history.
- Keep external identity integrations optional.
- Do not deploy or modify production infrastructure without explicit approval.

## Project status

**Foundation stage — not production ready.** Features will be marked complete only after implementation and tests.

## Contributions

Contributions, reviews, issue reports, and ideas are welcome. Please do not submit secrets, personal data, or production database exports in issues or pull requests.

## License

No open-source license has been added yet. Public visibility does not by itself grant permission to reuse, modify, or distribute the source code.