# MIRFAD — Product Requirements

## Mission
Simplify high-effort educational administration and help institutional teams complete common work with fewer steps, less duplication, and clearer accountability.

## Audience
The platform should support different educational institutions and their varied operating structures. Avoid hard-coded assumptions tied to one institution or jurisdiction.

## Identity and access
- Each person has an independent MIRFAD account associated with a unique email address.
- Email verification is mandatory for every newly registered account.
- Microsoft sign-in or directory integration is optional and never replaces MIRFAD identity.
- A user may belong to more than one institution.
- Authorization is enforced server-side for every protected operation.
- Institution data must be isolated at every data-access boundary.

## Functional domains
- Student records and enrollment, including bulk import, validation, duplicate detection, and class assignment.
- Timetables with teacher, room, subject, and availability constraints; conflict explanations and alternatives.
- Class attendance, lateness, repeated-absence detection, and follow-up.
- Exams, controlled grade entry, calculation, and performance analysis.
- Configurable communications, reusable templates, and delivery status.
- Operational dashboards, reports, and exports.
- A permission-aware assistant that can prepare work and recommend actions without fabricating records.

## UX requirements
- Arabic-first content and real RTL layout, while permitting additional languages.
- Responsive layouts for desktop, tablet, and mobile.
- Bulk actions, fast search, clear validation, accessible feedback, and role-based workspaces.
- Optimize the most frequent and time-consuming staff workflows first.

## Trust and safety requirements
- Sensitive writes and deletions require appropriate permissions and explicit confirmation.
- Log sensitive changes with actor, institution, action, entity, and timestamp.
- Do not claim external messaging or AI services are active until integrated and tested.
- Never expose credentials or real personal information in source control.
