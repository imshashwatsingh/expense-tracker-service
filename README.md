# Expense Tracker Service

[![CI](https://github.com/imshashwatsingh/expense-tracker-service/actions/workflows/ci.yml/badge.svg)](https://github.com/imshashwatsingh/expense-tracker-service/actions/workflows/ci.yml)
[![Deploy](https://github.com/imshashwatsingh/expense-tracker-service/actions/workflows/deploy.yml/badge.svg)](https://github.com/imshashwatsingh/expense-tracker-service/actions/workflows/deploy.yml)

Backend API for an expense tracker, built for personal and family use. It follows
a modular Express 5 architecture with Drizzle ORM over PostgreSQL on Neon,
email/password and Google authentication, OTP email verification, and automated
schema documentation.

> **Status:** early development. The foundation, database schema, auth, schema
> docs, and CI/CD pipeline are in place. Expense, category, budget, and reporting
> modules are next.

## Contents

- [Stack](#stack)
- [Architecture](#architecture)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Neon setup](#neon-setup)
- [API](#api)
- [Database and migrations](#database-and-migrations)
- [Schema documentation](#schema-documentation)
- [Scripts](#scripts)
- [Testing](#testing)
- [CI/CD](#cicd)
- [Project structure](#project-structure)
- [Contributing](#contributing)
- [Changelog](#changelog)

## Stack

| Layer      | Choice                                                 |
| ---------- | ------------------------------------------------------ |
| Runtime    | Node.js 22+, TypeScript, native ESM                    |
| Framework  | Express 5                                              |
| Database   | PostgreSQL on Neon, pooled runtime + direct migrations |
| ORM        | Drizzle ORM and Drizzle Kit                            |
| Validation | Zod                                                    |
| Auth       | Stateless JWTs, Argon2id, Google ID tokens             |
| Email      | Resend, SMTP, or console adapter                       |
| Logging    | pino with structured logs and redaction                |
| Tests      | Vitest and Supertest                                   |
| Hosting    | Vercel serverless functions                            |
| CI/CD      | GitHub Actions → migrations → Vercel deploy            |

## Architecture

The project keeps a deliberately small number of layers. There is no repository
layer and no dependency-injection container.

```text
HTTP request
  → Express app (helmet, CORS, rate limits, JSON body parsing)
  → logging middleware
  → route limiter
  → zod validation
  → authentication middleware (protected routes)
  → controller
  → service
  → Drizzle ORM
  → PostgreSQL (Neon)
```

- **Routes** declare paths and the middleware chain.
- **Controllers** only translate HTTP to service calls and response envelopes.
- **Services** own business rules and every database query.
- **`src/config`** is the only place that reads `process.env`.
- **Errors** are thrown as `ApiError` and rendered by one global handler.

Responses always use one of these shapes:

```json
{ "success": true, "message": "Success", "data": {} }
```

```json
{ "success": false, "message": "Bad request", "code": "validation_error" }
```

## Getting started

### Prerequisites

- Node.js 22 or newer (the repository pins 22 in `.nvmrc`).
- npm.
- A Neon project. There is intentionally no local database or Docker setup.

### Install and run

```bash
git clone https://github.com/imshashwatsingh/expense-tracker-service.git
cd expense-tracker-service

npm ci
cp .env.example .env
```

Fill `.env` with the Neon `dev` branch URLs and your secrets, then:

```bash
npm run db:migrate

npm run dev
```

Verify the service:

```bash
curl http://localhost:3000/health
curl http://localhost:3000/ready
```

`/health` never touches the database. `/ready` pings it with one retry.

The console email adapter prints OTP codes to the terminal, so you can complete
registration and password reset locally without a real email provider.

## Environment variables

Copy `.env.example` to `.env`. Never commit `.env`.

| Variable                     | Required      | Purpose                                                 |
| ---------------------------- | ------------- | ------------------------------------------------------- |
| `NODE_ENV`                   | no            | `development`, `test`, or `production`                  |
| `PORT`                       | no            | HTTP port, default `3000`                               |
| `DATABASE_URL`               | yes           | Pooled Neon URL used by the API at runtime              |
| `DATABASE_URL_UNPOOLED`      | migrations    | Direct Neon URL; falls back to `DATABASE_URL`           |
| `DB_SSL`                     | no            | `true` for Neon, `false` for a throwaway local database |
| `JWT_ACCESS_SECRET`          | yes           | Access token signing key, 32+ characters                |
| `JWT_REFRESH_SECRET`         | yes           | Refresh token signing key, 32+ characters               |
| `JWT_ACCESS_EXPIRES_IN`      | no            | Default `15m`                                           |
| `JWT_REFRESH_EXPIRES_IN`     | no            | Default `7d`                                            |
| `GOOGLE_CLIENT_IDS`          | production    | Comma-separated Web, Android and iOS client IDs         |
| `CORS_ORIGINS`               | no            | Comma-separated allowed frontend origins                |
| `EMAIL_PROVIDER`             | no            | `console`, `resend`, `smtp`, or unset to disable email  |
| `EMAIL_FROM`                 | with provider | Verified sender address                                 |
| `RESEND_API_KEY`             | with Resend   | Resend API key                                          |
| `SMTP_URL`                   | with SMTP     | SMTP connection URL                                     |
| `OTP_SECRET`                 | with provider | HMAC key for stored OTP codes, 32+ characters           |
| `REQUIRE_EMAIL_VERIFICATION` | no            | Default `true` when an email provider is set            |
| `LOG_LEVEL`                  | no            | pino level, default `info`                              |

When no email provider is configured, email verification is disabled and
registration signs the user in immediately. Google sign-in is disabled when
`GOOGLE_CLIENT_IDS` is empty.

## Neon setup

Use one Neon project with separate branches:

| Branch | Purpose                                  |
| ------ | ---------------------------------------- |
| `main` | Production API and production migrations |
| `dev`  | Local development                        |
| `test` | Optional integration test database       |

Each branch provides two connection strings:

- **Pooled** — the host contains `-pooler`. Use it for `DATABASE_URL`.
- **Direct / unpooled** — use it for `DATABASE_URL_UNPOOLED`, Drizzle Kit, and
  `npm run db:migrate`.

Local `.env` must point at `dev`, never `main`. Production values live in the
Vercel project settings, while the production migration URL is stored as a
GitHub `production` environment secret.

## API

### Health

| Method | Path      | Auth | Purpose                       |
| ------ | --------- | ---- | ----------------------------- |
| GET    | `/health` | no   | Liveness; no database access  |
| GET    | `/ready`  | no   | Readiness; pings the database |

### Auth

| Method | Path                        | Auth | Purpose                                         |
| ------ | --------------------------- | ---- | ----------------------------------------------- |
| POST   | `/api/auth/register`        | no   | Create an account and email a verification code |
| POST   | `/api/auth/verify-email`    | no   | Submit the code and receive tokens              |
| POST   | `/api/auth/resend-otp`      | no   | Send a new verification code                    |
| POST   | `/api/auth/login`           | no   | Email/password login                            |
| POST   | `/api/auth/forgot-password` | no   | Email a password reset code                     |
| POST   | `/api/auth/reset-password`  | no   | Submit the code and set a new password          |
| POST   | `/api/auth/google`          | no   | Exchange a Google ID token for app tokens       |
| POST   | `/api/auth/refresh`         | no   | Rotate an existing refresh token                |
| PUT    | `/api/auth/password`        | yes  | Change or add a password                        |
| GET    | `/api/auth/me`              | yes  | Current user                                    |

Protected routes expect:

```http
Authorization: Bearer <accessToken>
```

Passwords must be 10–128 characters. OTP codes are six digits, valid for 10
minutes, limited to five attempts, and resends have a 60-second cooldown.
Password reset and password change increment `token_version`, invalidating older
refresh tokens.

Registration returns `requiresEmailVerification: true` and no tokens when email
verification is enabled. The mobile app should show the code screen and call
`/verify-email`.

## Database and migrations

The schema lives in `src/db/schema` and is generated into
`src/db/migrations`. Both are committed.

```bash
# after changing a schema file
npx drizzle-kit generate --name add_expenses
npm run db:docs

# apply to the Neon dev branch
npm run db:migrate
```

Rules:

- Never edit a migration that has been applied anywhere. Fix forward.
- Add tables first, and add columns as nullable or with defaults, because the
  previous release runs against the new schema between migrate and deploy.
- Dropping or renaming takes two releases.
- Money is stored as integer minor units plus a currency column. Never floats.
- User-owned rows are always scoped by the authenticated user.

Migration files may start with a note that appears in the generated changelog:

```sql
-- note: add expenses table and user/time index
```

Production migrations only run through the deploy workflow, after verification
and before Vercel deploys.

## Schema documentation

`docs/SCHEMA.md` and `docs/SCHEMA_CHANGELOG.md` are generated from the Drizzle
schema and the migration journal.

```bash
npm run db:docs        # regenerate
npm run db:docs:check  # fail if docs are out of date
```

`docs/SCHEMA.md` contains a table-by-table reference, indexes, foreign keys, and
a Mermaid ER diagram. CI fails if the committed docs drift from the code. A
pre-commit hook regenerates them when schema files change.

## Scripts

| Script                  | What it does                                     |
| ----------------------- | ------------------------------------------------ |
| `npm run dev`           | Start the API with watch mode                    |
| `npm run build`         | Compile TypeScript to `dist`                     |
| `npm start`             | Run the compiled server                          |
| `npm run typecheck`     | Type-check without emitting                      |
| `npm run lint`          | ESLint with zero warnings                        |
| `npm run lint:fix`      | ESLint autofix                                   |
| `npm run format`        | Prettier write                                   |
| `npm run format:check`  | Prettier check                                   |
| `npm test`              | Vitest run                                       |
| `npm run test:watch`    | Vitest watch mode                                |
| `npm run db:generate`   | Generate a migration, then regenerate docs       |
| `npm run db:migrate`    | Apply pending migrations over the direct URL     |
| `npm run db:check`      | Check migration consistency                      |
| `npm run db:docs`       | Regenerate schema docs                           |
| `npm run db:docs:check` | Fail if schema docs drift                        |
| `npm run db:push`       | Throwaway experiments only, never real data      |
| `npm run db:studio`     | Open Drizzle Studio                              |
| `npm run readme:sync`   | Sync changelog into a collapsible README section |
| `npm run readme:check`  | Fail if the README changelog is stale            |

## Testing

```bash
npm test
```

- Unit-level HTTP tests use Supertest against the Express app.
- Validation and auth failures run without a database.
- Integration tests that need PostgreSQL should use the Neon `test` branch via
  `TEST_DATABASE_URL` locally, or the throwaway `postgres:17` service container
  in CI.
- Never point tests at the `dev` or `main` branch.

Run the full gate before opening a pull request:

```bash
npm run typecheck
npm run lint
npm run format:check
npm run db:check
npm run db:docs:check
npm run readme:check
npm test
npm run build
```

## CI/CD

Pull requests and non-`main` branches:

- install, typecheck, lint, format check;
- migration consistency and schema doc drift checks;
- migrate a throwaway `postgres:17` service container;
- run tests and build.

Push to `main`:

1. Run the same verification.
2. Apply migrations to the Neon `main` branch using `DATABASE_URL_UNPOOLED`.
3. Deploy the prebuilt app to Vercel.
4. Smoke test `/ready` on the new deployment.

Vercel's own Git auto-deploy is disabled, so a deploy cannot start before
migrations succeed. The production pipeline uses a concurrency group so only one
deploy runs at a time.

Secrets layout:

| Where                           | Values                                                                       |
| ------------------------------- | ---------------------------------------------------------------------------- |
| Local `.env`                    | Neon `dev` pooled + direct URLs, JWT, OTP, email, Google                     |
| Vercel runtime                  | Neon `main` pooled URL, JWT, OTP, email, Google, CORS, `DB_SSL`              |
| GitHub `production` environment | Neon `main` direct URL, `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` |
| CI jobs                         | Throwaway Postgres URL and dummy secrets; no Neon credentials                |

## Project structure

```text
api/index.ts                  Vercel serverless entry
src/app.ts                    Express composition root
src/server.ts                 Local server and graceful shutdown
src/config/                   Zod env schema, typed config, feature flags
src/common/                   logger, middleware, email, OTP, shared utils
src/db/                       pool, migrator, schema, migrations
src/modules/auth/             auth routes, controller, services, DTOs
src/modules/health/           health and readiness
scripts/                      schema docs and README changelog generators
docs/                         generated schema docs
changelog/                    changelog source of truth
tests/                        Vitest + Supertest tests
.github/workflows/            CI and production deploy
```

## Contributing

1. Create a branch per chunk, for example `chunk/03-expenses`.
2. Make the change in small steps and run the full gate.
3. Include schema, migration, generated docs, code, and tests in one commit.
4. Open a pull request into `main`.

The detailed end-to-end feature workflow, including the data flow and code
patterns, is documented in
[`.opencode/skills/expense-tracker-backend/SKILL.md`](.opencode/skills/expense-tracker-backend/SKILL.md).

## Changelog

The full history is maintained in
[`changelog/CHANGELOG.md`](changelog/CHANGELOG.md) and mirrored below by
`npm run readme:sync`. Expand the section below to view it.

<!-- changelog:start -->

<details>
<summary>Full changelog</summary>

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

</details>

<!-- changelog:end -->
