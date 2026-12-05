# Expense Tracker Backend: Setup Plan and Schema Doc

Built on imshashwatsingh/backend-template. Stack: Express 5 (ES modules, TypeScript), PostgreSQL on Neon, Drizzle ORM, email and password plus Google sign-in, hosted on Vercel and deployed through GitHub Actions. Open source, primarily for personal and family use.

## 1. Goals and principles

1. **Schema in code is the single source of truth.** Nobody writes SQL by hand. Schema files change, migrations are generated from them and committed.
2. **Everything configurable lives in one place.** Env validation, feature flags, seed data (default categories, bank sender IDs) all sit under version-controlled config.
3. **Docs are generated, never hand-maintained.** The schema doc and its changelog are produced from the Drizzle schema and the migration files, and CI fails if they drift.
4. **Self-hostable.** One docker compose up plus a .env gives a working backend for any contributor. Neon and Vercel are the production hosts, not requirements.
5. **Keep the template architecture.** Route, middleware (auth and validate), controller, service, DB. Drizzle replaces raw SQL inside services and nothing more. No repositories or DI containers.

**Migrations come first.** Every deploy applies pending schema migrations before the new code goes live, and a failed migration stops the deploy.

## 2. What the template gives us today

- Express 5, ES modules, raw pg Pool with lazy connect.
- Joi DTOs via a BaseDto class, ApiError and ApiResponse helpers, logging and error middleware.
- Email and password auth, JWT access and refresh tokens, a single refresh token stored on the users row.
- No migrations. The README lists SQL to run manually.
- An example module, useful only as a reference.

The plan below changes the data layer, config, and auth, and leaves the module structure alone.

## 3. Phase 0: Repo setup

- Create a new repo from the template, named something like expense-tracker-api.
- Add docker-compose.yml with Postgres (Redis later only if BullMQ is adopted).
- Pin Node with .nvmrc (20 or 22 LTS) and the engines field in package.json.
- Add TypeScript, ESLint (flat config), Prettier, husky and lint-staged, configured as described below.
- Add npm scripts: dev, build, start, typecheck, lint, format, test, and the db:\* family listed in section 5.

**TypeScript and lint setup**

The backend is TypeScript in strict mode. ESLint checks code quality and Prettier owns formatting, so style never shows up as a lint error. The template’s JavaScript files are converted in this phase and the example module is deleted.

**Project layout**

```
.
├── src/
│   ├── server.ts            # local and production bootstrap (listen)
│   ├── app.ts               # Express app, exported for Vercel
│   ├── config/              # env.ts, index.ts, features.ts
│   ├── common/              # middleware, utils (ApiError, ApiResponse), email sender
│   ├── db/                  # schema, migrations, seed, migrate.ts
│   ├── modules/
│   │   ├── health/
│   │   └── auth/            # routes, controller, service, dto (zod schemas)
│   └── types/
│       └── express.d.ts     # adds req.user to the Express Request type
├── scripts/                 # schema doc generators (TypeScript, run with tsx)
├── tests/
├── docs/
├── drizzle.config.ts
├── eslint.config.js
├── prettier.config.js
├── tsconfig.json            # typecheck for everything, no emit
├── tsconfig.build.json      # emit for src only
├── vitest.config.ts
├── vercel.json
├── .nvmrc
├── .env.example
└── package.json             # "type": "module"
```

**tsconfig.json**

```json
{
  "compilerOptions": {
    "target": "ES2023",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitOverride": true,
    "verbatimModuleSyntax": true,
    "isolatedModules": true,
    "resolveJsonModule": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "noEmit": true,
    "types": ["node"]
  },
  "include": ["src", "scripts", "tests", "drizzle.config.ts", "vitest.config.ts"]
}
```

tsconfig.build.json extends it with noEmit off, outDir dist, rootDir src, and an include limited to src, so tests and scripts never ship.

**eslint.config.js** (flat config, type-aware)

```js
import eslint from '@eslint/js';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';

export default defineConfig(
  { ignores: ['dist', '.vercel', 'coverage', 'src/db/migrations'] },
  eslint.configs.recommended,
  tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      // Express 5 handles rejected promises from async handlers
      '@typescript-eslint/no-misused-promises': [
        'error',
        { checksVoidReturn: { arguments: false } },
      ],
    },
  },
  { files: ['**/*.js'], extends: [tseslint.configs.disableTypeChecked] },
  prettier,
);
```

Check the exact helper names against the installed ESLint and typescript-eslint versions when you set this up.

**Why lint stays quiet**

- Only the recommended type-checked rules are on, not the strict or stylistic sets. Every rule is an error or off, so there are no warnings to ignore, and CI runs with --max-warnings 0.
- The Express handler check in no-misused-promises is off. Without that, every async route is flagged even though Express 5 handles it.
- Request bodies are parsed with zod immediately, so req.body (typed any) never flows on untyped and the no-unsafe rules stay silent.
- Unused variables and arguments are allowed when they start with an underscore.
- Plain JavaScript config files skip the type-aware rules.
- eslint-config-prettier comes last and switches off every formatting rule.

**TypeScript conventions**

- Relative imports end in .js (NodeNext resolution, correct for tsx, Node and Vercel). TypeScript errors on a missing extension, so no lint rule is needed. Set the editor to add it on auto-import (VS Code: typescript.preferences.importModuleSpecifierEnding set to js).
- Types come from the schema and zod. Row types use $inferSelect and $inferInsert, request types use z.infer, and drizzle-zod derives validators. No hand-written duplicate interfaces.
- req.user is typed once, by declaration merging in src/types/express.d.ts.
- No any. Unknown input is narrowed by zod at the boundary. An eslint-disable comment must state its reason.
- Only src/config reads process.env.
- Type-only imports use import type, enforced by verbatimModuleSyntax.
- Check at setup: confirm the installed drizzle-kit resolves the .js-suffixed imports between schema files. If it does not, point drizzle.config.ts at a glob of the schema files and keep cross-imports to columns.ts.

**Scripts**

| Script | Command |
| --- | --- |
| dev | tsx watch src/server.ts |
| build | tsc -p tsconfig.build.json |
| start | node dist/server.js |
| typecheck | tsc --noEmit |
| lint | eslint . --max-warnings 0 |
| lint:fix | eslint . --fix |
| format | prettier --write . |
| format:check | prettier --check . |
| test | vitest run |

The db:\* scripts keep the meaning from section 5. The ones that run TypeScript (db:migrate, db:seed, db:docs) go through tsx, and the drizzle-kit ones read drizzle.config.ts directly. husky runs lint-staged (eslint --fix and prettier --write on staged files) before each commit.

**Dependencies**

- Runtime: express, pg, drizzle-orm, drizzle-zod, zod, google-auth-library, @node-rs/argon2, resend, nodemailer, jsonwebtoken (or jose, which ships its own types), cors, helmet, pino, express-rate-limit.
- Dev: typescript, tsx, drizzle-kit, @types/node, @types/express (v5), @types/pg, @types/cors, @types/nodemailer, @types/supertest, eslint, @eslint/js, typescript-eslint, eslint-config-prettier, prettier, vitest, supertest, husky, lint-staged.

## 4. Phase 1: Config layer

```
src/config/
  env.ts        # zod-validated env, fails fast on boot with readable errors
  index.ts      # the only module that reads process.env, exports a typed config object
  features.ts   # feature flags (googleAuth, passwordAuth, gmailSync)
```

- Replace direct process.env reads across the template with the config object.
- Replace Joi with zod for env, and ideally for DTOs too, so drizzle-zod can derive request validators from tables and each entity is defined once.
- .env.example is the documented contract and mirrors the zod schema.

**Env variables**

| Variable | Required | Purpose |
| --- | --- | --- |
| PORT, NODE\_ENV | no | Server basics |
| DATABASE\_URL | yes | Pooled connection string (Neon host with -pooler) used by the API on Vercel |
| DATABASE\_URL\_UNPOOLED | migrations only | Direct connection used by db:migrate in GitHub Actions and locally. Falls back to DATABASE\_URL |
| DB\_SSL | no | Explicit SSL toggle, so SSL does not depend on NODE\_ENV |
| JWT\_ACCESS\_SECRET, JWT\_REFRESH\_SECRET | yes | Token signing |
| JWT\_ACCESS\_EXPIRES\_IN, JWT\_REFRESH\_EXPIRES\_IN | no | Defaults 15m and 7d |
| GOOGLE\_CLIENT\_IDS | yes | Comma-separated Web, Android and iOS client IDs accepted as token audience |
| CORS\_ORIGINS | no | Allowed frontend origins |
| EMAIL\_PROVIDER | no | resend, smtp or console. Unset turns the email features off |
| EMAIL\_FROM | with a provider | Sender address on a domain you control |
| RESEND\_API\_KEY | with resend | Resend API key |
| SMTP\_URL | with smtp | SMTP connection URL |
| OTP\_SECRET | with a provider | HMAC key for stored OTP codes |

## 5. Phase 2: Drizzle ORM and migrations

**Packages:** drizzle-orm, drizzle-kit (dev), drizzle-zod, plus the existing pg.

**Structure**

```
drizzle.config.ts        # dialect postgresql, schema path, out dir, unpooled URL
vercel.json              # Vercel project config
.github/workflows/
  ci.yml                 # pull request checks
  deploy.yml             # main branch: migrate first, then deploy to Vercel
src/db/
  index.ts               # drizzle({ client: pool, schema }) reusing the pg Pool
  columns.ts             # shared helpers: id, createdAt, updatedAt
  schema/
    index.ts             # re-exports every table
    users.ts
    oauth-accounts.ts
  migrations/            # generated SQL and meta/_journal.json, COMMITTED
  seed/
    index.ts             # idempotent runner
    categories.ts        # default categories as data
  migrate.ts             # programmatic migrator, run by the CI/CD migrate job
scripts/
  generate-schema-docs.ts
  generate-schema-changelog.ts
docs/
  SCHEMA.md              # generated, never edited by hand
  SCHEMA_CHANGELOG.md    # generated, never edited by hand
```

**The change loop**

1. Edit a file in src/db/schema.
2. Run npm run db:generate. This runs drizzle-kit generate with a descriptive name (for example --name add\_sessions) and then regenerates both docs.
3. Review the SQL, the SCHEMA.md diff and the changelog entry.
4. Commit schema, migration and docs together in one commit.
5. Run npm run db:migrate against your Neon dev branch. After the pull request merges, the pipeline runs it on production before deploying.

**Scripts**

| Script | What it does |
| --- | --- |
| db:generate | drizzle-kit generate, then db:docs |
| db:migrate | Apply pending migrations using the unpooled URL |
| db:push | Local throwaway experiments only, never real data |
| db:studio | Drizzle Studio |
| db:seed | Idempotent seeds (upsert or on conflict do nothing) |
| db:check | drizzle-kit check for migration consistency |
| db:docs | Regenerate SCHEMA.md and SCHEMA\_CHANGELOG.md |
| db:docs:check | Regenerate to a temp location and fail on any difference |

**Conventions**

- uuid primary keys using gen\_random\_uuid().
- timestamptz for every timestamp, with createdAt and updatedAt from shared helpers.
- Money as integer minor units (paise) plus a currency column. Never floats.
- Enums as text with a check constraint or a Drizzle pgEnum, decided once and applied everywhere.
- Services use Drizzle queries directly. No repository layer.
- Never edit a migration that has been applied anywhere. Fix forward with a new migration.

## 6. Phase 3: Neon specifics

- Use two connection strings. The pooled one (host contains -pooler) serves the API. The direct one serves drizzle-kit and migrate.js, because DDL behaves better off PgBouncer.
- On Vercel the API runs as serverless functions. Keep the pg driver with the node-postgres Drizzle adapter, set the pool max to 1 to 3 per function instance, and always use the pooled Neon URL. The Neon serverless driver is the fallback if connection errors appear under load.
- Cold starts: raise connectionTimeoutMillis to a few seconds, keep max very small (1 to 3 on Vercel), and attach a pool error handler so dropped idle connections cannot crash the process.
- Keep lazy connect. /health stays dependency-free and /ready pings the database with one retry.
- Connection string: sslmode=require is normalised by the template. If channel\_binding=require causes errors, remove it.
- Branching: use a dev branch for daily work, and a throwaway branch to rehearse each migration against real data, then delete it.
- Backups: rely on Neon point-in-time restore for the window your plan offers, and also schedule your own pg\_dump export.
- Keep docker compose Postgres in the repo so contributors and CI need no Neon account.
- Migrations run as the first job of the CI/CD pipeline, before the Vercel deploy (section 10).

## 7. Phase 4: Authentication with email and password, and Google

The client is a mobile app, so use native Google sign-in and verify on the backend instead of a browser redirect flow.

**Google sign-in flow**

1. The Expo app obtains a Google ID token.
2. It calls POST /api/auth/google with the idToken.
3. The backend verifies the token with google-auth-library (signature, audience against GOOGLE\_CLIENT\_IDS, expiry, email\_verified).
4. The backend finds or creates the user and links an oauth\_accounts row.
5. It returns its own access and refresh JWTs. The rest of the API never sees Google tokens.

**Email and password**

- POST /api/auth/register takes email, full name and password, hashes the password with argon2id, stores only the hash, and emails a verification code. @node-rs/argon2 ships prebuilt binaries, but verify it on Vercel. Node’s built-in scrypt is the zero-dependency fallback.
- POST /api/auth/login verifies the hash and, once the email is verified, returns the same access and refresh JWTs as Google sign-in. A wrong email and a wrong password give the same error, and the hash is still computed for unknown emails so timing does not reveal which accounts exist.
- zod validates passwords: at least 10 characters, at most 128, no composition rules.
- Login attempts are rate limited per IP and per email. An in-memory limiter is per function instance on Vercel and therefore weak, so use Vercel’s built-in rate limiting or a small attempts table, decided at implementation.

**Email OTP: verification and password reset**

- A 6-digit code is generated with crypto.randomInt and emailed. Only an HMAC of the code, keyed with OTP\_SECRET, is stored in email\_otps, never the code itself.
- A code is valid for 10 minutes, works once, and locks after 5 wrong attempts. Requesting a new code invalidates the previous one for the same purpose.
- Resends are limited to one per 60 seconds, with a small hourly cap per user and per IP. A request for an unknown email looks identical to a known one and sends nothing, so accounts cannot be enumerated.
- Registration creates the user unverified and emails a verification code. Password login returns no tokens until the email is verified. It answers with an email\_not\_verified error, which the app turns into the code screen.
- Forgot password emails a reset code. Submitting the code with a new password sets it, marks the email verified because the inbox is proven, and bumps token\_version so tokens on other devices stop working. This also lets the real owner take over an unverified registration.
- Emails contain only the code and its expiry, never a link, so there is nothing to phish. Templates are plain text with a minimal HTML version.
- Sending goes through one EmailSender interface with three adapters: Resend (HTTP API, the production default on Vercel), SMTP through nodemailer (for self-hosters), and a console adapter that prints the code for local development and tests.
- Reliable delivery from your own domain needs SPF and DKIM records on that domain. Check the chosen provider’s free-tier limits before relying on it.
- A self-hoster with no email provider turns off features.requireEmailVerification, and password reset stays disabled. Google sign-in is then the recovery path.
- Expired and consumed codes are deleted whenever a new code is requested, so no cron job is needed.

**Account linking rules**

- There is one user per email address, whichever method created it.
- Google sign-in with an email that has no account creates a verified user with no password.
- Google sign-in with an email that already has a verified password account links Google to it and keeps the password.
- Google sign-in with an email whose password account is still unverified links Google, marks the email verified, and clears the password hash, because that password was never proven to belong to the address owner. The owner can set a new one through the reset flow or while signed in.
- Registering with an email that already exists is rejected. If the existing account is unverified, the real owner uses forgot password to take it over with an OTP.
- A Google-only user can add a password later through PUT /api/auth/password and then use both methods.

**Tokens**

- The access token (15 minutes) and refresh token (7 days) are signed JWTs carrying the user id and a token\_version claim. No token is stored in the database.
- Refresh verifies signature and expiry, compares token\_version with the user row (one read), then issues a new access token and a new refresh token.
- Password reset and password change bump token\_version, so refresh tokens on other devices stop working. Access tokens already issued stay valid for up to 15 minutes.
- Logout means the app deletes its tokens. A stolen refresh token stays valid until it expires, the password changes, or the JWT secret is rotated.

**Access control**

- Anyone can register with email and password or sign in with a Google account, and every query is scoped to the signed-in user.
- Both methods are on by default. Self-hosters can switch either off with features.passwordAuth or features.googleAuth.

**Endpoints**

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| POST | /api/auth/register | no | Create an account and email a verification code |
| POST | /api/auth/verify-email | no | Submit the code, verify the email, return tokens |
| POST | /api/auth/resend-otp | no | Send a new verification code |
| POST | /api/auth/login | no | Log in with email and password |
| POST | /api/auth/forgot-password | no | Email a reset code (always answers the same) |
| POST | /api/auth/reset-password | no | Submit the code and a new password |
| POST | /api/auth/google | no | Exchange Google ID token for app tokens |
| POST | /api/auth/refresh | no | Verify refresh token, issue new access and refresh tokens |
| PUT | /api/auth/password | yes | Change the password (needs the current one), or add one to a Google-only account |
| GET | /api/auth/me | yes | Current user |

**Later, for Gmail reading:** a separate consent flow with gmail.readonly and offline access. Token storage in oauth\_accounts is decided in that phase, through a future migration. This is intentionally not built now.

## 8. Phase 5: Open-source hygiene

- README rewritten for self-hosting: quickstart, env table, Neon setup, email provider setup, and Google Cloud Console steps (consent screen, Web, Android and iOS client IDs).
- CONTRIBUTING.md explaining the schema change loop in section 5.
- SECURITY.md with a private reporting channel, since this handles financial data.
- License: MIT (see section 15).
- gitleaks in CI, and Dependabot.
- State plainly in the README what data the app stores and what it never stores (for example OTP messages).

## 9. Phase 6: Quality baseline

- Vitest and Supertest against a real Postgres. CI tests use a Postgres service container. Neon is touched only by the optional migration rehearsal in section 10. Migrations run before the suite, which tests them too.
- Structured logging with pino, request IDs, and redaction of tokens and emails.
- helmet, global rate limiting, and stricter limits on /api/auth/\*.
- /health for liveness and /ready for database readiness.

**CI pipeline order:** install, typecheck, lint, db:check, db:docs:check, migrate on the service container, test.

## 10. Phase 7: CI/CD and Vercel hosting

Every merge to main runs migrations against production first, and the Vercel deploy starts only if they succeed. GitHub Actions is the only thing that deploys.

**Hosting on Vercel**

- The Express app runs as a serverless function. The template already has a serverless export in server.js, which becomes the app.ts export in the TypeScript layout. Check Vercel’s current Express guidance for the exact entry file.
- Turn off Vercel’s automatic Git deployments (vercel.json, git.deploymentEnabled set to false, verify against Vercel’s docs), so no deploy can start before the migration job.
- Runtime env vars (DATABASE\_URL pooled, JWT secrets, GOOGLE\_CLIENT\_IDS, CORS\_ORIGINS, DB\_SSL) live in the Vercel project settings.
- DATABASE\_URL\_UNPOOLED, VERCEL\_TOKEN, VERCEL\_ORG\_ID and VERCEL\_PROJECT\_ID live only in GitHub secrets, scoped to a production environment.
- Functions are short-lived, so there is no cron inside the app. Background work later (Gmail sync) uses Vercel Cron or a scheduled GitHub Action that calls a protected endpoint.

**Pull request pipeline (ci.yml)**

1. Install dependencies, typecheck and lint.
2. db:check confirms the migrations are consistent.
3. db:docs:check confirms SCHEMA.md and the changelog match the code.
4. Start a Postgres service container, run db:migrate, run the tests.
5. Optional: rehearse the migrations on a temporary branch of the production Neon database, deleted after the run (Neon provides a GitHub Action for this, verify setup).

**Main branch pipeline (deploy.yml)**

1. Run the same checks as the pull request pipeline.
2. Job migrate: run db:migrate against production using DATABASE\_URL\_UNPOOLED. With nothing pending it does nothing, and a failure stops the pipeline here.
3. Job deploy, which needs migrate: vercel pull, vercel build, then vercel deploy with the prebuilt output to production.
4. Smoke test: call /ready on the new deployment, which pings the database.
5. A concurrency group allows one production pipeline at a time.

**Rules this ordering requires**

- The old code runs against the new schema between the migrate job and the deploy, and again after a rollback. Every migration must therefore work with the previous release: add tables first, add columns as nullable or with defaults.
- Dropping or renaming a column or table takes two releases. The first release stops using it and the second drops it. CI can flag DROP statements in new migrations for manual approval.
- Rollback means redeploying the previous Vercel deployment. The schema stays as it is, and a bad migration is fixed forward with a new one.
- Never edit a migration that has been applied.

## 11. The schema doc system (how it stays current)

Two files in docs/ are generated and committed. Humans never edit them.

**docs/SCHEMA.md** is generated by scripts/generate-schema-docs.ts. The script imports the schema index, reads each table with getTableConfig from drizzle-orm/pg-core, and writes:

- One section per table with columns (name, type, nullable, default), primary key, foreign keys with on-delete behaviour, unique constraints and indexes.
- A Mermaid ER diagram, which GitHub renders natively.
- A header with the timestamp of the latest migration, so a reader knows how current it is.

**docs/SCHEMA\_CHANGELOG.md** is generated by scripts/generate-schema-changelog.ts. It reads src/db/migrations/meta/\_journal.json for the ordered list of migrations, then parses each SQL file and lists the statements in plain form (created table, added column, dropped index, and so on). An optional first-line comment in a migration file, in the form -- note: reason for the change, is carried into the entry as the human explanation. Verify the journal and file format against your installed drizzle-kit version when implementing.

**Enforcement**

- db:generate always finishes by running db:docs, so the normal path updates the docs without extra effort.
- A pre-commit hook runs db:docs when anything under src/db/schema changes, and stages the output.
- CI runs db:docs:check. If regenerated docs differ from the committed ones, the build fails. This is the same drift principle as the migration check.
- Pull request template includes a checkbox: schema changes include the migration, the regenerated docs and a note line.

Result: code defines the schema, migrations record every change, and the docs are always a faithful projection of both.

## 12. Initial schema (version 0, planned)

This is what docs/SCHEMA.md should contain after the first migration. Once the generator exists, this section is replaced by the generated file.

### users

| Column | Type | Null | Default | Notes |
| --- | --- | --- | --- | --- |
| id | uuid | no | gen\_random\_uuid() | Primary key |
| email | text | no |  | Unique, stored lowercase |
| full\_name | text | no |  |  |
| password\_hash | text | yes |  | argon2id hash. Null for Google-only users |
| email\_verified\_at | timestamptz | yes |  | Set by an OTP or when Google confirms the address |
| token\_version | integer | no | 0 | Bumped on password reset and change, invalidates older tokens |
| avatar\_url | text | yes |  | From Google profile |
| is\_active | boolean | no | true | Soft disable |
| last\_login\_at | timestamptz | yes |  |  |
| created\_at | timestamptz | no | now() |  |
| updated\_at | timestamptz | no | now() |  |

Removed versus the template: refresh\_token and role. password\_hash stays but is nullable, because Google-only users have no password. token\_version is new: it is bumped on password reset and change so older tokens stop working.

### oauth\_accounts

| Column | Type | Null | Default | Notes |
| --- | --- | --- | --- | --- |
| id | uuid | no | gen\_random\_uuid() | Primary key |
| user\_id | uuid | no |  | FK to users.id, on delete cascade |
| provider | text | no |  | For example google |
| provider\_account\_id | text | no |  | Google sub claim |
| email | text | yes |  | Email at link time |
| created\_at | timestamptz | no | now() |  |
| updated\_at | timestamptz | no | now() |  |

Constraints: unique (provider, provider\_account\_id). Index on user\_id.

### email\_otps

| Column | Type | Null | Default | Notes |
| --- | --- | --- | --- | --- |
| id | uuid | no | gen\_random\_uuid() | Primary key |
| user\_id | uuid | no |  | FK to users.id, on delete cascade |
| purpose | text | no |  | verify\_email or password\_reset |
| code\_hmac | text | no |  | HMAC-SHA256 of the code, keyed with OTP\_SECRET |
| attempts | integer | no | 0 | Wrong tries, locked at 5 |
| expires\_at | timestamptz | no |  | Issue time plus 10 minutes |
| consumed\_at | timestamptz | yes |  | Set when the code is used |
| created\_at | timestamptz | no | now() |  |

Index on (user\_id, purpose). The service keeps one active code per user and purpose by deleting older rows when it issues a new one.

### Relationships

- users 1 to many oauth\_accounts
- users 1 to many email\_otps

### Planned tables, not part of this setup

accounts, transactions, raw\_messages, merchants, merchant\_aliases, categories, budgets, parser\_templates. These arrive with the app features, each through its own migration.

## 13. Schema changelog (seed)

| Version | Migration | Change | Note |
| --- | --- | --- | --- |
| 0000 | init\_auth | Create users, oauth\_accounts and email\_otps | Keeps the template email and password login, adds Google sign-in, and drops the refresh\_token column in favour of stateless JWTs |

Future entries are appended automatically by generate-schema-changelog.ts. Likely upcoming entries: add Gmail token columns to oauth\_accounts (encrypted), then the expense domain tables.

## 14. Execution order and checklist

1. Repo, TypeScript, ESLint and Prettier setup, Docker Postgres, scripts and CI skeleton.
2. src/config with zod env and both Neon URLs.
3. Drizzle installed, schema files for users and oauth\_accounts, first migration committed.
4. Schema doc and changelog generators, plus the pre-commit hook and CI drift checks.
5. Services moved off raw SQL. Example module removed or kept as a reference only.
6. Email and password login plus Google ID-token login, both issuing stateless JWT access and refresh tokens, with the account linking rules, plus OTP email verification and password reset.
7. Idempotent seed runner with default categories.
8. Tests against real Postgres, pino, helmet and rate limits, and the GitHub Actions pipeline that migrates first and then deploys to Vercel.
9. README, CONTRIBUTING and SECURITY for self-hosting.

**Done when:** a fresh clone with docker compose up, npm run db:migrate and npm run dev can sign in with Google, the CI drift checks pass, a merge to main migrates production before deploying to Vercel, and changing a schema file produces a migration, a regenerated SCHEMA.md and a changelog entry without any manual doc editing.

## 15. Decisions

| Decision | Choice | Reason |
| --- | --- | --- |
| Language | TypeScript, strict | Types flow from the Drizzle schema and zod |
| Login methods | Email and password, and Google | Both on by default, either can be switched off |
| Access control | Open signup, no invites | Every query is scoped to the signed-in user |
| Token model | Stateless JWTs with token\_version | No sessions table, and a password change revokes older tokens |
| Email verification and reset | OTP by email through an EmailSender interface | Resend in production, SMTP for self-hosters |
| License | MIT | Matches the template and keeps adoption friction-free. Hosted forks are possible, which is a low risk for a personal tool |
