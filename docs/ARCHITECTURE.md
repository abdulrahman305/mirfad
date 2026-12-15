# Architecture Notes

## Initial direction
Start with a modular TypeScript application rather than premature microservices. Keep module boundaries explicit so high-load or independently owned domains can be extracted later if justified.

## Layers
- App Router pages and layouts: presentation and navigation.
- Server-side application services: use cases and workflow orchestration.
- Domain modules: student records, timetables, attendance, assessments, communications, reporting.
- Data access: Prisma repositories; every institution-scoped query must receive trusted institution context.
- Integrations: email, optional identity providers, messaging, exports, and AI providers behind replaceable adapters.

## Non-negotiable boundaries
1. Browser input is untrusted.
2. Tenant scope comes from authenticated server context, not arbitrary request fields.
3. Authorization is checked at the operation boundary.
4. Sensitive changes produce audit events.
5. Provider integrations are optional and must fail safely when unconfigured.
6. Secrets are provided through environment configuration and are never committed.

## Deployment
The app should run as a Node.js service on a supported Linux VPS behind a TLS-terminating reverse proxy. Keep deployment scripts separate from application logic. Do not assume deployment has happened just because configuration exists.
