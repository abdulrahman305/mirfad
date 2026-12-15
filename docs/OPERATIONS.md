# Operations and recovery

This guide describes review and recovery steps. No production server, DNS record, database, or service has been changed by this project work.

## Readiness check

GET /api/health returns 200 only while the application can query PostgreSQL and returns 503 with no database details when the query fails. Use it for process readiness checks; do not use it as a replacement for application monitoring.

## Environment

Provide secrets through the hosting secret manager or a restricted service environment file. Never commit the production DATABASE_URL, SMTP password, rate-limit secret, session token, or customer data.

Required settings:

- DATABASE_URL: PostgreSQL connection string.
- AUTH_RATE_LIMIT_SECRET: random secret of at least 32 characters; changing it resets the keyed login-rate-limit identity mapping.
- APP_URL: public HTTPS origin in production.
- EMAIL_FROM, EMAIL_SERVER_HOST, EMAIL_SERVER_PORT, EMAIL_SERVER_USER, EMAIL_SERVER_PASSWORD: required to send verification and recovery messages.

Set NODE_ENV=production in the service manager. Production session cookies then use the Secure __Host- cookie name and email links require HTTPS.

## Database migration

1. Identify the actual database and its schema/migration history.
2. Take a verified backup before applying migrations.
3. Review every new migration against the database shape and expected table locks.
4. Apply with the release process after a staging restore and application verification.
5. Never run prisma migrate reset against a database with real data.
6. Do not baseline an existing database until its schema has been compared with the baseline migration.

The migrations in this branch are additive, but their behavior has not been exercised against MIRFAD production data.

## Backup and restore

Use an encrypted backup destination with access controls separate from the application server. A reasonable initial policy is daily logical backups plus provider-managed point-in-time recovery where available; choose retention to match institutional and legal requirements. Include PostgreSQL roles/schema ownership recovery instructions in the organization's private runbook, not this public repository.

A release operator should:

- Record backup time, database identity, migration revision, and backup checksum.
- Verify the backup can be decrypted and inspected without exposing a dump to public logs.
- Restore into an isolated staging database on a regular schedule.
- Run application checks against the restored copy and confirm expected institution, user, student, grade, attendance, and audit counts.
- Keep production credentials out of commands, terminal output, CI logs, and artifacts.
- Require explicit approval before restoring or replacing any production database.
- Preserve the prior production backup until the new release and rollback window have passed.

Backups can contain student records and account data; encrypt them in transit and at rest, restrict access, and apply the institution's retention policy.

## Deployment boundary

The target IONOS machine, operating system, running services, resource limits, firewall, DNS, TLS proxy, email DNS, persistent service manager, monitoring, and current backup setup have not been inspected. No deployment artifact should be applied until those details are reviewed. Preserve existing MX, SPF, DKIM, DMARC, and autodiscover DNS records during any future domain work.

A production release still needs successful build and integration checks, staging verification, SMTP delivery validation, migration review, a rollback plan, and explicit deployment approval.
