# Changelog

All notable changes to this project are recorded here. The same history is
rendered inside [`README.md`](../README.md) by `npm run readme:sync`; this file
is the source of truth.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
Entries are ordered newest first.

## 2026-12-05 — Remove HTTP request IDs

### Changed

- Removed `x-request-id` generation, response headers, and request-log fields.
  Authorization Bearer handling is unchanged.

## 2026-12-05 — Logger sanitization and compact README changelog

### Changed

- Request logs omit host/process identifiers, exclude URL query strings, and
  sanitize client-supplied request IDs and sensitive fields.
- The synced changelog is rendered inside a collapsed, GitHub-supported
  `<details>` section to keep the README compact while retaining the full
  changelog in the README.

## 2026-12-05 — Logging hardening, Vercel/Husky fix and docs workflow

### Fixed

- Console email adapter no longer logs recipient/subject/body (PII); it logs a
  non-PII message instead, reducing risk of leaking OTPs or email content in logs.
- Vercel install no longer runs Husky via `prepare` in CI/production installs by
  using a guarded `scripts/install-husky.js` (skips when `CI`/`VERCEL` is set or
  no `.git`).

### Added

- Project skill `changelog-readme` to require updating `changelog/CHANGELOG.md`
  and `README.md` after finishing code changes (with guidance on when README is
  unchanged).

### Changed

- `package.json` `prepare` script now invokes `node scripts/install-husky.js`
  instead of `husky` directly.

## 2026-12-05 — Authentication, Neon database and CI/CD

### Added

- Zod-validated environment config with fail-fast boot errors, cross-field
  checks, and a documented `.env.example`.
- Drizzle schema for `users`, `oauth_accounts`, and `email_otps`, with the
  initial `0000_init` migration applied to Neon.
- Pooled Neon connection for the API, direct/unpooled connection for
  `drizzle-kit` and `db:migrate`, SSL normalisation, and a lazy pool.
- `/health` liveness probe and `/ready` database readiness probe with one retry.
- Email/password auth: register, verify email, resend OTP, login, forgot/reset
  password, change password, and current-user endpoint.
- Google sign-in by verifying Google ID tokens, with account linking rules and
  `oauth_accounts` support.
- Stateless access and refresh JWTs with `token_version`; password reset and
  change invalidate older refresh tokens.
- Argon2id password hashing, dummy-hash timing protection, and password policy
  validation.
- HMAC-stored 6-digit OTPs with 10-minute expiry, 5-attempt limit, 60-second
  resend gap, and one active code per user and purpose.
- Email sender interface with console, Resend, and SMTP adapters plus plain-text
  and minimal HTML templates.
- Structured pino logging with request IDs and redaction, helmet, CORS
  allowlist, global rate limiting, and stricter auth/OTP limits.
- Generated schema documentation: `docs/SCHEMA.md` with a Mermaid ER diagram and
  `docs/SCHEMA_CHANGELOG.md` built from the migration journal.
- `db:docs` and `db:docs:check` drift enforcement, plus a pre-commit hook that
  regenerates docs when schema files change.
- GitHub Actions CI on pull requests and a main-branch deploy pipeline that
  migrates Neon before deploying to Vercel and smoke tests `/ready`.
- Vercel serverless entrypoint and `vercel.json` with automatic Git deployments
  disabled.
- Project skill documenting the end-to-end feature workflow and architecture.

### Changed

- Replaced the minimal environment reader with the typed config layer and
  feature flags.
- Mounted health routes at the application root so `/health` and `/ready` are
  top-level endpoints.
- Standardised error responses to include stable machine-readable codes.
- Extended server shutdown to close the database pool cleanly.

### Security

- OTP codes are never stored or logged in plain text.
- Login returns the same error for unknown emails and wrong passwords.
- Unknown or already-verified addresses get identical resend/forgot responses.
- User-owned rows are scoped by the authenticated user in every query.
- Production deploy is impossible unless migrations succeed first.

### Validated

- `npm ci`, typecheck, lint, format check, build, and 6 tests pass.
- `db:check` and `db:docs:check` pass.
- Migration applied to the Neon `dev` branch.
- `/health` and `/ready` return 200 against Neon.
- Full auth flow passed: register → OTP verify → me → refresh → login → forgot →
  reset → old refresh rejected → login with new password.

## 2026-12-05 — Chunk 1: TypeScript server skeleton

### Added

- TypeScript Express 5 project with strict compiler settings, NodeNext ESM, and
  `.js`-suffixed relative imports.
- ESLint flat config with type-aware rules, Prettier, EditorConfig, and Node 22
  pinned through `.nvmrc`.
- Modular health module following route → controller → service layering.
- Shared API response envelope and operational `ApiError` helpers.
- Global error handler and JSON 404 responses.
- Vitest and Supertest smoke tests for `/health` and unknown routes.
- `dev`, `build`, `start`, `typecheck`, `lint`, `format`, and `test` scripts.
- Project documentation plan kept under `plans/`.
