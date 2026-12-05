---
name: Expense Tracker Backend Feature
description: Add or change a feature end-to-end in this Express 5 + Drizzle + Neon backend. Use when creating a module, table, migration, API endpoint, auth rule, email flow, test, or schema doc change.
---

# Expense Tracker backend: add a feature end-to-end

Use this skill whenever you change this codebase. It describes the request flow,
the layering rules, the schema/migration loop, and the exact checks that must
pass before a commit.

## Golden rules

1. Build in small chunks. Run `npm run typecheck`, `npm run lint`, `npm test`,
   `npm run build`, and `npm run format:check` after each chunk.
2. Keep the template architecture: **route → middleware → controller → service → DB**.
   No repository layer, no dependency injection container.
3. Only `src/config/env.ts` reads `process.env`. Everywhere else import
   `config` from `src/config/index.ts` or `features` from `src/config/features.ts`.
4. Request input is validated with zod in middleware before the controller.
   Controllers cast `req.body` to the inferred zod input type and do no parsing.
5. Services own business rules and all Drizzle queries. They throw `ApiError`.
   Controllers only call services and wrap results in `ApiResponse`.
6. Relative imports always end in `.js` (NodeNext ESM). Use `import type` for
   types.
7. Never edit an applied migration. Fix forward with a new migration.
8. Schema, migration, generated docs, and code change in the same commit.
9. The database is Neon only. There is no local Postgres and no Docker.
   Runtime uses the pooled URL; migrations use the unpooled/direct URL.
10. Secrets live in `.env` locally, Vercel project settings at runtime, and
    GitHub `production` environment secrets for migrations/deploys. Never commit
    `.env`.

## Repository map

```text
api/index.ts                  Vercel serverless entry (exports the Express app)
src/app.ts                    composition root: helmet, CORS, logging, limits, routes
src/server.ts                 Node listener + graceful shutdown for local/self-host
src/config/env.ts             zod env schema, fails fast on boot
src/config/index.ts           typed config object
src/config/features.ts        feature flags derived from config
src/common/
  logger.ts                   pino with redaction
  middleware/                 logging, validate, error, rate limits
  utils/                      ApiError, ApiResponse, JWT, argon2, OTP helpers
  email/                      EmailSender interface + console/Resend/SMTP adapters
  otp/                        OTP generation and HMAC helpers
src/db/
  index.ts                    pg Pool + drizzle({ client: pool, schema })
  migrate.ts                  programmatic migrator for CI/CD
  columns.ts                  shared id, createdAt, updatedAt helpers
  schema/                     one file per table, re-exported from index.ts
  migrations/                 generated SQL + meta journal, committed
src/modules/<feature>/
  <feature>.routes.ts         paths, middleware chain, controller binding
  <feature>.controller.ts     HTTP boundary only
  <feature>.service.ts        business logic + Drizzle queries
  <feature>.types.ts          API-facing types (optional)
  dto/<feature>.dto.ts        zod schemas + z.infer input types
  <feature>.middleware.ts     feature-specific middleware (optional)
scripts/                      schema doc generators
docs/SCHEMA.md                generated, never hand-edited
docs/SCHEMA_CHANGELOG.md      generated, never hand-edited
.github/workflows/ci.yml      pull request checks + throwaway Postgres
.github/workflows/deploy.yml  main: verify → migrate production → deploy → smoke
```

## Data flow for one request

```text
HTTP
  → app.ts (helmet, CORS, rate limit, JSON body limit)
  → logging middleware (request id, structured log)
  → route limiter (auth/login/otp where relevant)
  → validate(zodSchema)            rejects 400 validation_error
  → authenticate (protected routes) verifies Bearer JWT, reloads user,
                                   compares token_version
  → controller                     ApiResponse.ok/created, next(error)
  → service                        ApiError + Drizzle queries, no HTTP
  → db/index.ts                    pg pool → Neon pooled URL
  → global error handler           ApiError → { success:false, message, code }
```

Response envelope:

```json
{ "success": true, "message": "Success", "data": {} }
{ "success": false, "message": "Bad request", "code": "validation_error" }
```

## Adding a feature: the full sequence

Assume a new protected resource, `expenses`, owned by the signed-in user.

### 1. Define the table

Create `src/db/schema/expenses.ts`; re-export it from `src/db/schema/index.ts`.

```ts
import { index, integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

import { createdAt, id, updatedAt } from '../columns.js';
import { users } from './users.js';

export const expenses = pgTable(
  'expenses',
  {
    id,
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    amountMinor: integer('amount_minor').notNull(), // paise, never floats
    currency: text('currency').notNull().default('INR'),
    spentAt: timestamp('spent_at', { withTimezone: true }).notNull(),
    createdAt,
    updatedAt,
  },
  (table) => [index('expenses_user_spent_at_index').on(table.userId, table.spentAt)],
);

export type Expense = typeof expenses.$inferSelect;
export type NewExpense = typeof expenses.$inferInsert;
```

Conventions: uuid PKs with `gen_random_uuid()`, timestamptz everywhere, money as
integer minor units plus currency, enums as text + check constraint (or pgEnum,
but apply one convention everywhere), user-owned rows always have `user_id` with
`onDelete: 'cascade'`.

### 2. Generate migration and docs together

```bash
npx drizzle-kit generate --name add_expenses
npm run db:docs
```

- Review `src/db/migrations/NNNN_add_expenses.sql`.
- Add a human note as the first line when useful:
  `-- note: add expenses table and user/time index`
- Regenerate docs so the note lands in the changelog.
- For local development, apply to the Neon `dev` branch with `npm run db:migrate`.
- Commit schema + migration + docs in one commit.

The pre-commit hook runs `lint-staged`; when a schema file changes it runs
`npm run db:docs` and stages the generated docs.

### 3. Add zod DTOs

`src/modules/expenses/dto/expense.dto.ts`

```ts
import { z } from 'zod';

const amountMinor = z.number().int().positive();
const currency = z.string().length(3).toUpperCase();

export const createExpenseSchema = z.object({
  title: z.string().trim().min(1).max(200),
  amountMinor,
  currency: currency.default('INR'),
  spentAt: z.coerce.date(),
});

export const updateExpenseSchema = createExpenseSchema.partial();

export const expenseIdParamsSchema = z.object({
  id: z.string().uuid(),
});

export type CreateExpenseInput = z.infer<typeof createExpenseSchema>;
export type UpdateExpenseInput = z.infer<typeof updateExpenseSchema>;
```

Validation middleware currently validates `req.body`. For params or query, add a
small variant (for example `validateParams`) beside `validate.middleware.ts`
and use it in the route chain.

### 4. Write the service

`src/modules/expenses/expense.service.ts`

```ts
import { and, desc, eq } from 'drizzle-orm';

import ApiError from '../../common/utils/api-error.js';
import { db } from '../../db/index.js';
import { expenses, type Expense } from '../../db/schema/index.js';
import type { CreateExpenseInput, UpdateExpenseInput } from './dto/expense.dto.js';

const findOwned = async (userId: string, expenseId: string): Promise<Expense> => {
  const [expense] = await db
    .select()
    .from(expenses)
    .where(and(eq(expenses.id, expenseId), eq(expenses.userId, userId)))
    .limit(1);

  if (!expense) {
    throw ApiError.notFound('Expense not found', 'expense_not_found');
  }

  return expense;
};

export const listExpenses = (userId: string): Promise<Expense[]> =>
  db.select().from(expenses).where(eq(expenses.userId, userId)).orderBy(desc(expenses.spentAt));

export const createExpense = async (
  userId: string,
  input: CreateExpenseInput,
): Promise<Expense> => {
  const [created] = await db
    .insert(expenses)
    .values({ userId, ...input })
    .returning();

  if (!created) {
    throw ApiError.internal('Could not create the expense');
  }

  return created;
};

export const updateExpense = async (
  userId: string,
  expenseId: string,
  input: UpdateExpenseInput,
): Promise<Expense> => {
  await findOwned(userId, expenseId);
  const [updated] = await db
    .update(expenses)
    .set({ ...input, updatedAt: new Date() })
    .where(and(eq(expenses.id, expenseId), eq(expenses.userId, userId)))
    .returning();

  if (!updated) {
    throw ApiError.internal('Could not update the expense');
  }

  return updated;
};

export const deleteExpense = async (userId: string, expenseId: string): Promise<void> => {
  await findOwned(userId, expenseId);
  await db.delete(expenses).where(and(eq(expenses.id, expenseId), eq(expenses.userId, userId)));
};
```

Rules: every user-owned query includes `userId`; never rely on the client to send
it. Use `ApiError.notFound` (not 403) for another user's row so existence is not
leaked. Keep Drizzle queries in services.

### 5. Write the controller

`src/modules/expenses/expense.controller.ts`

```ts
import type { NextFunction, Request, Response } from 'express';

import ApiError from '../../common/utils/api-error.js';
import ApiResponse from '../../common/utils/api-response.js';
import * as expenseService from './expense.service.js';
import type { CreateExpenseInput, UpdateExpenseInput } from './dto/expense.dto.js';

const requireUser = (req: Request) => {
  if (!req.user) {
    throw ApiError.unauthorized('Authentication required', 'auth_required');
  }
  return req.user;
};

export const list = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = requireUser(req);
    ApiResponse.ok(res, 'Expenses loaded', {
      expenses: await expenseService.listExpenses(user.id),
    });
  } catch (error) {
    next(error);
  }
};

export const create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = requireUser(req);
    const expense = await expenseService.createExpense(user.id, req.body as CreateExpenseInput);
    ApiResponse.created(res, 'Expense created', { expense });
  } catch (error) {
    next(error);
  }
};

export const update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = requireUser(req);
    const expense = await expenseService.updateExpense(
      user.id,
      String(req.params.id),
      req.body as UpdateExpenseInput,
    );
    ApiResponse.ok(res, 'Expense updated', { expense });
  } catch (error) {
    next(error);
  }
};

export const remove = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = requireUser(req);
    await expenseService.deleteExpense(user.id, String(req.params.id));
    ApiResponse.ok(res, 'Expense deleted');
  } catch (error) {
    next(error);
  }
};
```

### 6. Write the routes and mount them

`src/modules/expenses/expense.routes.ts`

```ts
import { Router } from 'express';

import { validate } from '../../common/middleware/validate.middleware.js';
import authenticate from '../auth/auth.middleware.js';
import * as expenseController from './expense.controller.js';
import { createExpenseSchema, updateExpenseSchema } from './dto/expense.dto.js';

const router = Router();

router.use(authenticate);

router.get('/', expenseController.list);
router.post('/', validate(createExpenseSchema), expenseController.create);
router.patch('/:id', validate(updateExpenseSchema), expenseController.update);
router.delete('/:id', expenseController.remove);

export default router;
```

In `src/app.ts`:

```ts
import expenseRoutes from './modules/expenses/expense.routes.js';

app.use('/api/expenses', expenseRoutes);
```

Mount routers without duplicating paths inside the route file. Health routes are
mounted at the root because they declare `/health` and `/ready` themselves.

### 7. Add tests

Add `tests/expenses.test.ts`. At minimum cover:

- validation failures (400, `validation_error`) without touching the DB;
- 401 for missing/invalid tokens;
- ownership: user A cannot read, update, or delete user B's row (404);
- happy path create → list → update → delete against the test database.

Validation and auth failures are cheap and DB-free. Integration tests need a
database; the CI workflow provides a throwaway `postgres:17` service container,
runs `db:migrate` first, then `npm test`. Locally, point a separate
`TEST_DATABASE_URL` at the Neon `test` branch and never at `dev` or `main`.
Truncate tables between tests.

### 8. Run the full gate

```bash
npm run typecheck
npm run lint
npm run format:check
npm run db:check
npm run db:docs:check
npm test
npm run build
```

For a new migration against Neon dev, also run `npm run db:migrate` and smoke
test `GET /ready`. Both must pass before committing.

### 9. Commit

One feature or one chunk per commit, including schema, migration, docs, code and
tests. Example:

```bash
git add src scripts docs tests package.json
git commit -m "feat(expenses): add CRUD endpoints and migration"
```

Husky runs lint-staged; the schema hook regenerates docs. Never commit `.env`,
`dist`, or unapplied generated files.

## Changing an existing table

1. Edit the schema file.
2. `npx drizzle-kit generate --name <short_description>`.
3. Add or update the `-- note:` line in the new SQL file.
4. `npm run db:docs`.
5. Review SQL + docs diff; apply with `npm run db:migrate`.
6. Run the full gate.

Backward-compatibility rules for production:

- Old code runs against the new schema between migrate and deploy, and after a
  rollback.
- Add tables first, add columns as nullable or with defaults.
- Dropping or renaming takes two releases: stop using it, then drop it.
- Never edit an applied migration; fix forward.

## Auth patterns

- Tokens: `issueTokenPair(userId, tokenVersion)` returns access (15m) and refresh
  (7d) JWTs. No token rows in the DB.
- Protected route: `router.use(authenticate)` or add `authenticate` per route.
  It sets `req.user` to `PublicUser` and rejects `token_version` mismatches.
- After password reset/change, increment `token_version` so all refresh tokens
  are invalidated.
- Login timing: always verify against a hash, using `getDummyPasswordHash()` for
  unknown emails, and return the same invalid-credentials error.
- Email verification: registration creates an unverified user and issues an OTP
  only when `features.requireEmailVerification` is true. When no email provider
  is configured, registration signs in immediately.
- OTPs: 6 digits, HMAC stored only, 10 minute TTL, 5 attempts, 60 second resend
  gap, one active code per user/purpose. Never store or log the raw code.
- Password reset proves inbox ownership, so it also sets `email_verified_at`.
- Every user-owned query filters by `req.user.id`.

## Config and feature flags

- Add a variable to `src/config/env.ts` (zod), then expose it from
  `src/config/index.ts`. Update `.env.example` in the same change.
- Conditional requirements (for example `RESEND_API_KEY` when
  `EMAIL_PROVIDER=resend`) belong in `superRefine`.
- `config.requireEmailVerification` is true only when an email provider is set
  and `REQUIRE_EMAIL_VERIFICATION` is true.
- Feature flags live in `src/config/features.ts`.

## Email

- Use `emailSender` from `src/common/email/index.ts`; never instantiate an
  adapter in a module.
- Templates live in `src/common/email/templates.ts`; plain text + minimal HTML,
  code and expiry only, never links.
- Adapters: console (local/tests), Resend (production default), SMTP
  (self-hosters). Unset provider disables email features.

## Errors and logging

- `ApiError.badRequest/unauthorized/forbidden/notFound/conflict/tooManyRequests/internal`.
  Include a stable machine-readable `code`.
- Throw inside services; never format HTTP responses there.
- Controllers pass errors to `next(error)`.
- Never log request bodies, tokens, passwords, OTP codes, or emails. pino
  redaction is a second line of defence, not permission to log secrets.
- Public errors reveal no account existence or ownership details.

## Database and Neon

- `src/db/index.ts`: pooled URL, `DB_SSL`, small pool (3 production, 5 dev),
  connection timeout, idle error handler. Keep connections lazy.
- `src/db/migrate.ts`: unpooled URL, `max: 1`, uses
  `DATABASE_URL_UNPOOLED`, falls back to `DATABASE_URL`.
- `/health` never touches the DB. `/ready` pings with one retry.
- Commands: `db:generate`, `db:migrate`, `db:check`, `db:docs`, `db:docs:check`,
  `db:push` (throwaway experiments only), `db:studio`.
- Neon branches: `main` production, `dev` local development, optional `test` for
  integration tests. Runtime uses pooled URLs; migrations use direct URLs.
- Do not use `db:push` on real data.

## Schema docs

- `docs/SCHEMA.md` and `docs/SCHEMA_CHANGELOG.md` are generated from
  `getTableConfig` and the migration journal. Never edit them by hand.
- `db:docs` regenerates; `db:docs:check` fails on drift. CI runs the check.
- New migrations can start with `-- note: reason` to appear in the changelog.

## CI/CD

Pull request / non-main (`ci.yml`): install → typecheck → lint → format check →
`db:check` → `db:docs:check` → migrate on a throwaway Postgres service → test →
build. No Neon secrets.

Main (`deploy.yml`): same verification, then `migrate` against the Neon `main`
unpooled URL (GitHub `production` environment secret), then Vercel prebuilt
deploy, then smoke test `/ready`. `concurrency: production`, no cancellation.
Vercel Git auto-deploys are disabled in `vercel.json` so migrations always run
first.

Environment layout:

| Where                         | Values                                                                   |
| ----------------------------- | ------------------------------------------------------------------------ |
| Local `.env`                  | Neon dev pooled + unpooled, JWT, OTP, email, Google IDs                  |
| Vercel runtime                | Neon main pooled, JWT, OTP, email, Google IDs, CORS, `DB_SSL=true`       |
| GitHub production environment | Neon main unpooled, `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` |
| CI job                        | throwaway Postgres URL + dummy JWT/OTP values, console email             |

## Common pitfalls

- Health routes are mounted at the app root; adding `/health` to the mount path
  produces `/health/health`.
- Missing `.js` extension on a relative import breaks NodeNext and Vercel.
- `z.coerce.boolean()` treats `"false"` as true; use an explicit enum transform.
- `drizzle-kit generate` must run before `db:docs`; docs read the journal.
- Editing an applied migration breaks checksums and production history.
- Tests import `app.ts`, which imports `config` and lazily creates the pool.
  Validation-only tests therefore do not need a database, but they still need
  valid env values (`DATABASE_URL` and 32+ character JWT secrets).
- Vitest sets `NODE_ENV=test`; rate limiters skip in tests and pino is silent.
- Never put the Neon `main` URL in a local `.env`.
- Do not run destructive SQL against Neon `dev` or `main`; use a throwaway branch.

## Definition of done

A feature is done when the schema, migration, generated docs, service,
controller, route, config (if any), tests, and gate all agree, and
`GET /ready` is healthy after applying the migration.
