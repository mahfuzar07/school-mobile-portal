# EduCore mobile agent instructions

This app is the single React Native client for Parent, Student and Teacher experiences. Before implementation, read workspace `../AGENTS.md`, `../docs/01_PRD.md`–`../docs/07_Implementation_Patterns.md`, inspect this app's actual framework/package scripts and established navigation/auth/API patterns. Do not assume Expo or a shared monorepo package until verified.

- Consume the NestJS API contract; never put authoritative permission checks, attendance calculations, grades, balances or payment rules only in the client.
- Enforce role-aware navigation for UX and rely on server-side record scope. A parent may access only linked children; teacher access follows server-assigned classes/permissions.
- Secure session/token storage, refresh/rotation, logout/revocation, push notification routing and private document downloads using existing platform conventions.
- Do not include provider secrets in the app bundle. Do not expose private student/staff information in notifications, analytics, logs, screenshots or crash reports without approved policy.
- Preserve accessible mobile navigation, loading/empty/error states, offline/retry behavior where supported, and clear pending/success/failure feedback.
- Trace API changes into portal, public website and mobile when they share a contract. Update `../docs/06_Plan.md` only when acceptance evidence is complete.
- Inspect scripts before checks. Report exact static/unit/build/device results; do not claim physical-device QA from a build alone. Never target production services without explicit request.
