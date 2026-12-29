# Infisical for local development

**Status:** shipped · **Date:** 2026-12-29

Implemented and verified on the `chore/infisical-local-dev` feature branch.
Shipped here records completion of this unit, not a merge or production
deployment. Arpan confirmed the local setup is complete.

## Goal

Implement the supplied local-development guide:
one in-memory Infisical snapshot per `node scripts/dev.mjs` startup, with no local
secret file and the existing Docker, Maven, watch and readiness workflow.

## Out of scope

Changes to CI or production authentication/secret delivery, application SDKs,
application changes, credential migration, automatic login/rotation and deleting
existing secret files. This does not mean production lacks Infisical: the existing
`prod /backend` → AWS SSM Parameter Store → Elastic Beanstalk and `prod /frontend`
→ Vercel Production Secret Syncs are documented in
[ADR-034](../decisions/ADR-034-local-secrets-through-native-infisical-cli.md). No
production integration or workflow was implemented or changed by this unit.

## Decisions taken

- The user explicitly requested implementation of the supplied guide on 2026-12-29;
  that request authorizes this scope before code changes.
- The user requested a new worktree from current `main`, overriding the usual
  `develop` branch starting point. The eventual PR still targets `develop`.
- Use the installed native CLI, fixed arguments and captured output. Arpan
  amended the root-folder assumption after initialization: retain the existing
  `dev /backend` and `dev /frontend` folders, retrieve each once and merge one
  snapshot. Reject known keys placed in the wrong service folder.
- Arpan explicitly approved a one-time local database password rotation to the
  shared development value, using safely quoted SQL without deleting data or
  changing shared Infisical values. This is not automatic startup behavior.
- Validate existing database credentials without modifying roles or deleting volumes.
- Keep stop/down/help offline; `--env-only` aliases `--check-secrets`.

## Open questions

No implementation decisions remain open. CLI login/project initialization,
real development-secret validation, local password rotation, existing-volume
startup, both health URLs and both Watch reload paths succeeded. Arpan confirmed the local Infisical setup is complete on 2026-12-29.
No credentials were pasted into chat or committed.

## Files expected to change

`scripts/dev.mjs`, a small loader module and Node tests, `docker/docker-compose.yml`,
`docker/.env.example`, `CONTRIBUTING.md`, `docs/architecture/dev-script.md`, the
documentation index and `scripts/docs-map.json`.

## Verification

- `node --test scripts/dev*.test.mjs` — dummy CLI output and mocked Docker/watch.
- Native CLI JSON contract check against a loopback API with dummy values only.
- Compose interpolation and missing-secret guards with dummy values only.
- `node scripts/check-links.mjs` and `node scripts/check-docs.mjs`.
- Applicable existing `scripts/verify.mjs` checks; report environment limitations.
- Arpan: normal, `--jar`, `--rebuild`, Ctrl+C, fresh/existing volume, both health
  URLs, uploads and hot reload after login/migration. Never reset shared data.

## To update at wrap-up

Completed on 2026-12-29: implementation and CI-boundary docs/stamps, infrastructure
completion log, manual follow-up queue, STATUS, BUG-076 index and its rule,
accepted [ADR-034](../decisions/ADR-034-local-secrets-through-native-infisical-cli.md),
and a generated commit message. Arpan requested `/wrap-up`, superseding this
spec's earlier instruction to leave its status approved until manual checks.

All 13 development-script checks passed again for wrap-up. Plain `verify.mjs`
selected no committed changes; the explicit script suite covers this unit's
uncommitted code. Before commit, frontend lint/type checking/build and all 533 frontend tests
passed; backend migration lint and all 289 unit tests also passed. A private
temporary cache resolved a shared Jest cache access error, and pausing Compose
Watch resolved the Maven jar rename failure. Terraform is not installed locally;
its checks remain enforced by CI. Integration suites were not run. Existing live checks are recorded in
[`dev-script.md`](../architecture/dev-script.md#verification-and-remaining-checks).

Arpan accepted ADR-034 and confirmed local Infisical setup is complete on
2026-12-29. The additional migration-acceptance TODO was removed at his request.
The implementation and onboarding instructions were committed and pushed as
`5c9aa84`; no secret file was deleted by this documentation cleanup.
