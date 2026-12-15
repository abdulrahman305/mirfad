# Self-hosted deployment and operations

MIRFAD is deployed on infrastructure controlled by its owner. Vercel, Railway, Render, Supabase-hosted runtime services, and other mandatory third-party application-hosting platforms are not part of the production architecture.

## Target production architecture

- **Compute:** the existing owner-managed AlmaLinux/Plesk server, subject to a capacity and security audit. The application runs as a dedicated, unprivileged Linux service account.
- **Web runtime:** Node.js 22 LTS and the Next.js production server, behind the server's Nginx/Apache reverse proxy and Plesk-managed TLS. Do not use `next dev` in production.
- **Database:** PostgreSQL managed on infrastructure controlled by the owner. The application uses Prisma. MariaDB is not supported by the current Prisma schema.
- **Files:** private server-side storage with explicit size/type limits, non-public storage paths, and a backup policy. Do not put student files in a public web directory.
- **Email:** owner-configured SMTP relay. Email verification remains mandatory for every platform account; Microsoft integration is optional and must never replace the verified-email identity.
- **Operations:** GitHub is the source-code and review system, not the production runtime. Plesk/server is the deployment and runtime control plane. GitHub Actions provides build/test checks only.

## Release process

1. Review and merge a change only after CI passes and its security impact is understood.
2. Take a verified PostgreSQL backup before any schema migration.
3. Fetch the approved commit on the server and install exactly from the committed lockfile using `npm ci`.
4. Run `npx prisma generate`, then `npm run build`.
5. Apply reviewed migrations explicitly with `npx prisma migrate deploy`. Never run migrations automatically on every application restart or unreviewed push.
6. Start/reload the production process using the server's service manager or the supported Plesk Node.js integration.
7. Run health checks against the local upstream and public HTTPS endpoint. Verify authentication, email delivery, and database connectivity without using real student data.
8. Keep the previous known-good release available and document the rollback command. A failed health check must stop promotion and restore the previous release.

## Reliability and security requirements

- Run the application as a dedicated non-root user; keep PostgreSQL private to localhost or a private network.
- Expose only required web ports publicly. Restrict SSH and administrative interfaces to trusted IPs or a VPN; enforce key-based SSH and MFA in Plesk where available.
- Keep secrets in Plesk/server environment configuration or a root-readable secret store. Never commit `.env` files, tokens, database URLs, SMTP passwords, private keys, or webhook URLs.
- Set `DATABASE_URL`, `AUTH_RATE_LIMIT_SECRET`, `APP_URL`, and SMTP settings before enabling public registration.
- Use TLS, secure cookies, rate limits, audit logs, least-privilege database credentials, and tenant-scoped authorization.
- Back up PostgreSQL and uploaded files on a schedule to a separate owner-controlled destination; encrypt backups, restrict access, and regularly test restoration.
- Monitor disk space, memory, CPU, database connections, application errors, HTTP 5xx, certificate expiry, and backup freshness. Alert on failed backups and failed health checks.
- Do not claim production readiness until restore testing, tenant-isolation tests, CI, and public health checks have passed.

## Managing the server from ChatGPT

The intended operator workflow is a narrow, authenticated management channel from ChatGPT to the owner-controlled server. It should expose audited, allow-listed operations such as:

- inspect service status, deployment version, health checks, resource usage, and recent redacted logs;
- run approved build and test commands;
- create a database backup and verify its completion;
- deploy a specific reviewed commit, run health checks, and roll back to a named previous release;
- inspect TLS expiry, disk capacity, queue status, and backup age.

This channel must not be an unrestricted public shell. Use a dedicated service identity, short-lived credentials, VPN or mutually authenticated transport, command allow-lists, immutable audit logs, and explicit approval for destructive or production-impacting actions (including migrations, database restore, firewall changes, and deleting data). Never send secrets or student records into chat or logs.

## Current verified status

- The repository contains a Plesk deployment guide and the application uses Next.js with Prisma/PostgreSQL.
- The actual server connection, Plesk Git remote/webhook, production environment variables, SMTP, database backup/restore, and public deployment have **not** been verified from this repository.
- A successful deployment must be confirmed from the server and by an HTTPS health check. Documentation alone is not proof that deployment is active.
