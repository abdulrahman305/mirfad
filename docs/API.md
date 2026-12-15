# MIRFAD API v1

The stable API base is `https://mirfad.me/api/v1`. Version 1 currently covers platform identity, institution selection, students/classes, student CSV imports, and attendance. JSON request and response bodies use UTF-8.

## Authentication

For public account requests from a native app, send `X-MIRFAD-Client: native`. This marker is only accepted when the request has no `Origin` header; browser requests with an Origin still have to match the application host. Native clients call `POST /auth/login` with:

```json
{
  "email": "staff@example.org",
  "password": "a-long-password",
  "institutionId": "institution-id",
  "client": "native"
}
```

When the account belongs to multiple institutions, omit `institutionId` first. A `409` response returns the available memberships; repeat login with the selected institution ID. Email verification is required before a session is issued.

A successful native login returns an opaque bearer token and expiry:

```json
{
  "user": { "id": "user-id", "email": "staff@example.org", "name": "Staff" },
  "institution": { "id": "institution-id", "name": "School", "slug": "school", "role": "TEACHER" },
  "accessToken": "opaque-token",
  "tokenType": "Bearer",
  "expiresAt": "2026-12-22T00:00:00.000Z"
}
```

Send it on subsequent requests as `Authorization: Bearer <accessToken>`. Sessions expire after seven days. Use `POST /auth/logout` with the bearer header to revoke the session. If a session expires, sign in again. The browser client uses a secure HttpOnly cookie instead; both credential forms resolve through the same verified identity, membership, permission, revocation, and expiry checks.

Store tokens only in iOS Keychain or Android Keystore backed secure storage. Do not put them in logs, URLs, analytics, or general preferences. Native clients do not need browser CORS access. Do not add permissive CORS headers to enable them.

All protected endpoints derive the current user and role from the session. The institution ID in the URL selects the requested scope, and the server verifies membership and operation permissions for every request.

## Current endpoints

All paths below are relative to `/api/v1`.

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/auth/register` | Create a MIRFAD identity and institution, then send email verification. Requires configured SMTP. |
| POST | `/auth/verify-email` | Consume a one-use verification token. |
| POST | `/auth/resend-verification` | Resend email verification with a generic response. |
| POST | `/auth/forgot-password` | Request password recovery with a generic response. |
| POST | `/auth/reset-password` | Consume a one-use reset token and revoke existing sessions. |
| POST | `/auth/login` | Sign in; native clients set `client: "native"` and receive a bearer token. |
| POST | `/auth/logout` | Revoke current cookie or bearer session. |
| GET | `/institutions/{institutionId}/students` | Search students. Supports `q`, `classGroupId`, `status`, `limit`, and `cursor`. |
| GET | `/institutions/{institutionId}/classes` | List classes. |
| POST | `/institutions/{institutionId}/classes` | Create a class (authorized staff only). |
| POST | `/institutions/{institutionId}/students` | Register one student. |
| GET | `/institutions/{institutionId}/students/{studentId}` | Read a tenant-scoped profile, attendance history, and published grades when permitted. |
| PATCH | `/institutions/{institutionId}/students/{studentId}` | Confirmed profile status or class update. |
| POST | `/institutions/{institutionId}/students/bulk-update` | Confirmed update of up to 500 students. |
| POST | `/institutions/{institutionId}/students/import/preview` | Validate a CSV import without writing records. |
| POST | `/institutions/{institutionId}/students/import` | Import CSV when the request includes `confirm: true`. |
| GET | `/institutions/{institutionId}/classes/{classGroupId}/attendance?date=YYYY-MM-DD` | Read the class roster and attendance for a date. |
| GET/POST | `/institutions/{institutionId}/assessments` | List or create assessments. |
| GET/POST | `/institutions/{institutionId}/assessments/{assessmentId}/grades` | Read a roster or enter grades in bulk. Corrections need approval permission and confirmation. |
| POST | `/institutions/{institutionId}/assessments/{assessmentId}/approve` | Confirm and publish complete approved grade rosters. |
| GET | `/institutions/{institutionId}/reports/attendance` | Read attendance summaries and repeated absence indicators. |
| GET | `/institutions/{institutionId}/reports/grades` | Read published grade averages and staff review indicators. |
| GET | `/institutions/{institutionId}/reports/{attendance,grades}?format=csv` | Export CSV with `reports:export`. |
| GET/POST | `/institutions/{institutionId}/timetables` | List or create plans with class, teacher, subject, room, and weekly requirements. |
| POST | `/institutions/{institutionId}/timetables/{planId}/generate` | Generate a draft without teacher, class, or room collisions. |
| POST | `/institutions/{institutionId}/timetables/{planId}/publish` | Explicitly confirm a complete timetable before publishing. |
| POST | `/institutions/{institutionId}/teacher-availability` | Set weekly teacher availability. |
| GET/PATCH | `/institutions/{institutionId}/notifications` | Read personal notifications or mark one read. |
| GET/POST | `/institutions/{institutionId}/communications/drafts` | List or create internal message drafts. |
| POST | `/institutions/{institutionId}/communications/drafts/{draftId}/send` | Confirm delivery into MIRFAD's in-app notification center. |
| POST | `/institutions/{institutionId}/ai/operations` | Run permission-aware, read-only operational analysis. |
| POST | `/institutions/{institutionId}/classes/{classGroupId}/attendance` | Record a complete roster; corrections require the correction permission. |

Use `Content-Type: application/json` for JSON POST bodies. Student imports accept CSV text in the JSON `csv` field or a base64 encoded `.xlsx` workbook in `xlsxBase64`, with an optional `classGroupId`. Excel files are limited to 2 MB compressed and 8 MB expanded; only the first worksheet is read, formula cells are rejected, and standard English or Arabic headers are validated. Imports are validated before confirmation and run transactionally.

Responses use standard HTTP status codes: `401` for missing/invalid session, `403` for insufficient permission, `400` for invalid input, `409` for institution selection, and `429` for authentication rate limits. Error bodies contain a safe `error` message.

## Client compatibility

The API is independent of React and browser cookie behavior when bearer authentication is used. Keep the API base configurable in native app builds, decode JSON defensively, and treat enum additions and optional response fields as forward-compatible. Account registration, email verification, password recovery, and login can all be called from a native client using the documented JSON bodies and native client header. Email links currently open the MIRFAD web routes; a future app can either complete the token POST in-app or use platform universal/app links. The server does not provide refresh tokens, push notifications, offline synchronization, or a mobile application.
