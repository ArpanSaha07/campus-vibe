# ADR-034 — Infisical as the secret source for local development and production

**Status:** Accepted
**Date:** 2026-12-29
**Decided in:** supplied scope and
[spec](../specs/2026-12-29-infisical-local-development.md), including Arpan's
approval to retain the existing development folders.
**Participants:** Arpan. **ADR approval:** Approved
**Implemented in:** [local startup](../architecture/dev-script.md), implemented
and verified on `chore/infisical-local-dev`; awaiting merge into `develop`.
**Production clarification (2026-12-29):** Arpan confirmed the existing
production Secret Sync architecture. This documents existing configuration,
not a new deployment or change to the approved local implementation.

## Context

Local startup previously generated a secret-bearing `docker/.env` and could
reset the shared database role when a worktree created a new file. The supplied
scope requires removing that plaintext dependency while keeping the same Node,
Docker, Maven and Watch command, with no application SDK or CI/production change.
Arpan's project already stores development settings in `/backend` and `/frontend`;
he approved using those folders instead of moving values to root.

The implementation fixes those paths in `scripts/lib/dev-secrets.mjs:21`, loads
them through native bounded subprocesses at `scripts/lib/dev-secrets.mjs:120`,
and creates the Compose environment at `scripts/lib/dev-secrets.mjs:104`.
Normal startup validates that snapshot before Docker at `scripts/dev.mjs:418`.

Production already uses Infisical as its source of truth. The local work brings
development under the same secret manager, but intentionally uses a different
delivery mechanism: personal CLI runtime injection rather than cloud Secret
Syncs. CI remains isolated and uses generated test-only values.

## Options considered

### Retain the local secret file

This keeps startup available offline after initial setup and needs no secrets
manager login. It also leaves persistent plaintext in each workspace and makes
worktree/database credential drift a manual concern. It does not meet the
requested removal of the file dependency.

### Native CLI with personal login and runtime injection — chosen

Install the CLI once and keep its personal authentication outside the repository.
Retrieve each approved folder once, validate both, and pass one in-memory
snapshot to every Compose operation. This keeps the existing startup entry point
and avoids new application dependencies or machine credentials, at the cost of
requiring the CLI, a valid login and Infisical availability for startup.

### Run the CLI through a Node package or npx

This can avoid a global installation but still uses the CLI. It adds a Node
package/install path to a repository whose root has no package dependency for
startup. The supplied scope explicitly selected the already-installed native
executable, so another package/bootstrap mechanism has no current benefit.

### Node SDK or direct HTTPS client

These can avoid the CLI executable, but the supplied design would then need a
separate authentication/bootstrap flow and machine identity credentials. That
introduces another secret to distribute and maintain, plus code outside the
approved local runtime boundary. Neither is included in this unit.

## Decision

Use the native Infisical CLI from `node scripts/dev.mjs`, with personal login,
only the `dev` environment, and exactly `/backend` and `/frontend`. Validate the
combined snapshot before startup, retain explicit per-service mappings, and
disable local `.env` loading without changing CI's test-only file behavior.

## Production secret delivery (existing, confirmed by Arpan)

| Scope | Infisical source | Delivery and consumer |
|---|---|---|
| Local | Development (`dev`), `/backend` and `/frontend` | Native CLI → in-memory Compose environment → the explicitly mapped services |
| Production backend | Production (`prod`), `/backend` | Automatic AWS Parameter Store Secret Sync → encrypted SSM parameters in `ca-central-1` at `/campusvibe/prod/backend/<KEY>` → Elastic Beanstalk environment-secret ARN references → Spring Boot environment variables |
| Production frontend | Production (`prod`), `/frontend` | Native Vercel Secret Sync → Vercel project `campus-vibe`, Production environment → Next.js build/runtime variables |
| CI | None | Workflow-generated test values; GitHub OIDC is separately used to deploy to AWS |

The production configuration was verified during the 2026-12-28 setup (28 EB
properties mapped to Parameter Store, no plaintext properties; five Vercel
variables imported). The local feature did not re-query the cloud accounts.
The frontend sync has automatic updates and deletion protection enabled.
The backend uses Parameter Store, not AWS Secrets Manager or an Infisical SDK.
The EB instance role needs scoped SSM read access and any required KMS decrypt permissions; the Infisical AWS
connection writes the parameters. Neither the application nor its deployment
bundle needs an Infisical credential or CLI. Never commit secret values.

**Changes and rotation:** edit synced production keys in Infisical, not in the
destination. Wait for the relevant Secret Sync to succeed. For backend values,
Elastic Beanstalk does not automatically refresh running instances or discover
new parameter names: map any new application variable to its parameter ARN,
then redeploy/refresh the EB environment (AWS also supports `UpdateEnvironment`
or `RestartAppServer`). Recheck health and affected features. For frontend
values, redeploy Vercel so a new build/runtime gets the synced values; old
builds retain their values. Coordinate paired frontend/backend settings, such as the Google client ID or
Turnstile site key and secret key. Keep all backend secrets out of
`NEXT_PUBLIC_*`. Deleting a source key is not sufficient to remove an EB mapping
or a deletion-protected destination setting. Remove obsolete mappings/settings
explicitly only after checking consumers. No automated EB or Vercel refresh
has been added by this branch.

See [EB production runbook](../../docker/EB-DEPLOYMENT.md),
[AWS environment-secret refresh](https://docs.aws.amazon.com/elasticbeanstalk/latest/dg/AWSHowTo.secrets.env-vars.html),
[Infisical Secret Syncs](https://infisical.com/docs/integrations/secret-syncs/overview)
and [Vercel environment variable updates](https://vercel.com/docs/environment-variables/managing-environment-variables).

## Consequences

- Developers sign in and initialize the non-secret project pointer once, then
  restart the normal dev command to refresh values. Startup has no file or
  production fallback; help and teardown remain offline.
- Only allowlisted keys enter Compose, and known keys in the wrong folder fail.
  Maven and unrelated child processes receive no application snapshot. Frontend
  receives only its existing public/API settings.
- Existing shared database credentials must match. Startup checks the `db`
  network route and never rotates roles or deletes volumes. The one-time local
  rotation performed for this migration was separately authorized by Arpan.
- Runtime injection removes workspace plaintext generation; it does not hide
  container environments from users with Docker access or remove CLI auth state.
- Production Secret Syncs and their EB/Vercel runtime mappings predate this
  branch; CI and deployments retain their variable contracts and authentication.
  Fresh-volume behavior is mocked; Arpan confirmed local setup complete on
  2026-12-29 (see the [local implementation record](../architecture/dev-script.md)).
  The previous migration-acceptance TODO was removed at his request; no shared
  volume was reset or secret file deleted by the documentation follow-up.

## Revisit when

Reopen this decision before introducing Infisical into CI, replacing the local
native CLI with an SDK/machine credential, changing the established production
sync destinations or authentication, automating production refresh, or expanding
the allowed folders and service variable contract. A supported platform unable
to use the native CLI also warrants review. The trigger is mirrored in
[`ci-and-build.md`](../../.claude/rules/ci-and-build.md) and documented in the
[infrastructure queue](../TODO/todo.md#infrastructure--cicd).
