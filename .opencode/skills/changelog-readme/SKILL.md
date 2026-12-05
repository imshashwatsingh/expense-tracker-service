---
name: Changelog and README Maintenance
description: After finishing code changes, always update the repo changelog and README when relevant. Use this at the end of any non-trivial change set (features, fixes, refactors, config/infra, docs-impacting work) before finalizing/committing.
---

# Changelog and README maintenance (do this every time you finish code)

When you finish implementing a change (or a chunk that is ready to ship), you **must** keep docs in sync:

1. **Changelog**: update `changelog/CHANGELOG.md`
2. **README**: update `README.md` if the change affects how someone uses, runs, configures, deploys, or understands the project

Do not skip this. If nothing changes for one of them, explicitly note why in your handoff (e.g. “README unchanged: internal refactor only”).

## 1) Update `changelog/CHANGELOG.md`

- Follow the existing format/style in that file (headings, dates, bullets). Match what is already there.
- Add an entry for **today’s date** if the section for today does not exist; otherwise append under the correct date heading.
- Write clear bullets from the user/developer impact perspective:
  - What changed
  - Why it matters (if not obvious)
  - Any migration/ops notes (env vars, commands, breaking changes)
- For bug fixes, say what was broken and what is now true.
- For security/privacy fixes (e.g. stop logging PII), call it out explicitly.

Example bullet style (adapt to existing conventions):

- `Fixed Vercel build failing on install by using a CI-safe Husky prepare script (`scripts/install-husky.js`).`

## 2) Update `README.md` when relevant

Update README if any of these are affected:

- Setup/install/run commands (`npm ...`, scripts)
- Environment variables or `.env.example` behavior
- API endpoints, auth flows, or notable behavior changes
- Deployment (Vercel/CI) steps or requirements
- Project structure notes that readers rely on
- Features list, limitations, or “how it works” summaries

If the change is purely internal (no user-facing or contributor-facing impact), you may leave README unchanged, but say so.

## 3) Order of work (recommended)

- Make code/tests/docs changes.
- Run the project’s normal checks if applicable (typecheck/lint/test/build) as appropriate for the change.
- Update `changelog/CHANGELOG.md` and `README.md` (if needed).
- Only then finalize commit/push instructions.

## 4) Commit hygiene

- Include `changelog/CHANGELOG.md` and `README.md` in the same commit as the related code change when they are part of the same work.
- Do not leave changelog/README updates for “later” if the work is being handed off or pushed now.

## Quick checklist (before you stop)

- [ ] `changelog/CHANGELOG.md` updated (or confirmed not needed? no—update it)
- [ ] `README.md` updated if behavior/setup/deploy/API changed (or explicitly state unchanged)
- [ ] Entries are accurate and match what shipped
