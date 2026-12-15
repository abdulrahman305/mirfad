# MIRFAD Status Report

**Report date:** 2026-12-15 UTC  
**Repository:** [abdulrahman305/mirfad](https://github.com/abdulrahman305/mirfad)  
**Default branch at review:** `main`  
**Current work:** [PR #5 — Return validation errors for malformed student JSON](https://github.com/abdulrahman305/mirfad/pull/5)

## Executive summary

The three supplied prompts cover related but distinct work: the MIRFAD school platform (prompt 1), a server-side management/MCP agent for an AlmaLinux/Plesk host (prompt 2), and a specific repository audit and delivery task (prompt 3). Prompt 3 identifies the repository and delivery mechanism, so repository work was performed against that project. Prompt 1 supplies the product and security principles used in this review.

A focused student API error-handling fix and unit tests have been committed to feature branch `codex/student-json-validation` and opened as PR #5. The PR remains open and unmerged. The GitHub connection currently reports no CI workflow runs or commit statuses for it. This environment cannot resolve `github.com` for a local clone, so dependency installation, local tests, Prisma validation, type checking, lint, and build were not run. No checks are claimed as passing.

Prompt 2's server agent and graphical desktop acceptance criteria remain unmet. The available shell is isolated from host systemd, network listeners, and the actual desktop session. No server configuration, production service, database, DNS record, or credential was changed.

## 1. Repository state and PR #4

Repository metadata identifies `main` as the default branch. At review time, its latest commit was:

- `c98deeb343ffea985e6d8002da3f9337a61542ad627ebb3b568c76b3fbdc19dd`
- Commit message: merge PR #4, “Scope operations assistant task counts to teacher classes”
- GitHub reports the merge commit as verified.

PR #4 is confirmed merged. Its final change adds `buildDraftAssessmentScope` in `src/lib/operations-agent.ts`, uses that scope for draft assessment counts, and adds tests for assigned classes, no assigned classes, and institution-wide administrative scope. Its roadmap diff records the platform's current implementation boundary and remaining release requirements.

The PR description says automated tests were not run for PR #4. The GitHub Actions API currently returns zero workflow runs for the repository's default branch. Therefore, the merged change is confirmed present, but no successful test result for it was found.

## 2. Project architecture and current product boundary

Repository documentation describes a TypeScript monolith using Next.js App Router, React, Tailwind CSS, PostgreSQL, Prisma, Zod, and Vitest. The documented CI workflow includes Prisma Client generation, TypeScript checking, unit tests, ESLint, and production build.

The README and development roadmap report an existing foundation for:

- MIRFAD email/password accounts with mandatory email verification, revocable hashed sessions, and account rate limiting.
- Institution membership and role-based permissions resolved from verified server sessions.
- Tenant-scoped student and class workflows, including CSV/XLSX import preview, bulk updates, and student profiles.
- Class attendance entry, correction controls, history, absence reports, and CSV exports.
- Assessment and grade entry/approval.
- Timetable planning and conflict checks.
- Internal notifications, operational dashboards, reports, and a deterministic read-only operations assistant.
- Arabic-first RTL pages for the implemented workflows.

Documented gaps include database-backed authorization and tenant-isolation tests, browser end-to-end tests, XLSX field mapping, PDF/XLSX report exports, parent-linked accounts, external email/SMS/WhatsApp/push delivery and tracking, scheduled reports, and operational backup/restore/monitoring validation. External messaging and generative AI are not represented as operational. The repository documents itself as an early operational foundation, not production-ready.

This review used GitHub's repository API to inspect metadata, the PR #4 diff, project documentation, schema, and selected source files. It was not a full local repository audit: dependencies were not installed and the full automated test/build suite could not be run.

## 3. Change implemented in PR #5

**Problem:** Student creation called `request.json()` directly. Invalid JSON throws before service validation, so the route's generic error handler returned HTTP 500 for a malformed client request.

**Change:** The route now uses the existing safe parsing behavior. The parser was extracted to `src/lib/request-json.ts`; invalid JSON resolves to `null`, which is rejected by the existing student input schema and handled as a client validation error. Added `src/lib/request-json.test.ts` for valid and malformed request bodies.

Files in PR #5:

- `src/app/api/institutions/[institutionId]/students/route.ts`
- `src/lib/http.ts`
- `src/lib/request-json.ts` (new)
- `src/lib/request-json.test.ts` (new)

The change does not alter identity, permissions, tenant scope, database schema, or stored data. PR #5 targets `main`, is open and unmerged, and GitHub reports it mergeable at the latest check.

## 4. Verification status

| Check | Result |
| --- | --- |
| PR #4 merged and final diff inspected | Confirmed |
| Current default branch and latest commit inspected | Confirmed through GitHub API |
| PR #5 source files reviewed after writing | Confirmed through GitHub API |
| Local dependency installation | Not run; local clone failed because this shell could not resolve `github.com` |
| Prisma schema validation / client generation | Not run |
| TypeScript check | Not run |
| Unit tests | Added for request JSON parsing; not executed |
| Lint | Not run |
| Production build | Not run |
| GitHub Actions for PR #5 | No runs or commit statuses reported at report time |
| Database-backed authorization / tenant-isolation tests | Not run |
| Browser, RTL, responsive, and real-user workflow tests | Not run |

No test, build, or deployment result is claimed as passing.

## 5. Server-management environment (prompt 2)

The existing read-only assessment at `/tmp/SERVER_MANAGEMENT_ASSESSMENT.md` reports that this session is a sandbox rather than a usable host administration session. PID 1 is `codex-linux-san`; systemd control is denied; network listener inspection is unavailable; only session processes are visible; and the expected Plesk CLI is absent from this session. XRDP/XFCE packages and configuration metadata are visible, but a live desktop session and screenshot/input path are not accessible.

The assessment also records a SELinux state mismatch (`getenforce` reported Disabled while `/etc/selinux/config` says enforcing), and notes that firewall state cannot be inspected here. No resolution was attempted. No packages were installed and no services, firewall, XRDP, Plesk, DNS, production database, or server configuration were changed.

Consequently, the required authenticated ChatGPT-to-MCP connection, harmless remote diagnostic, controlled file operation, actual desktop screenshot, and verified mouse/keyboard interaction have not been demonstrated. A server-side management agent is not deployed.

## 6. Security and data integrity

- PR #5 preserves server-side authorization and tenant checks and sends malformed input through existing schema validation.
- No student data or production data was used.
- No secret, credential, token, or private key was accessed or committed.
- No migration or destructive operation was performed.
- PR #4's assignment-aware teacher scope is present in the merged mainline code, but broader role and tenant isolation still need database-backed integration tests.
- Production deployment is not approved or ready based on this work.

## 7. Remaining work and next steps

1. Obtain a development environment with repository checkout/network access, or use an authorized CI runner, and run the full documented CI sequence on PR #5. Fix any failures and record actual results.
2. Add database-backed authenticated API tests for tenant isolation, assigned-class teacher access, administrator boundaries, and transaction behavior.
3. Add end-to-end tests for core Arabic RTL and responsive school workflows.
4. Review existing database migration history against a restored non-production database before any deployment.
5. For prompt 2, provide a host-connected session with systemd, listener/firewall, SELinux policy, and live desktop visibility. Then stage and review a least-privilege MCP/GUI design before enabling services.
6. Keep PR #5 unmerged until its checks and review are complete. Do not deploy to production, change DNS, alter production databases, or expose management ports without the required explicit approval.

## 8. Recovery

PR #5 has not been merged, so no default-branch or production rollback is needed. If the change is rejected, close the PR and delete branch `codex/student-json-validation`; no production rollback is required. The repository report is documentation-only.
