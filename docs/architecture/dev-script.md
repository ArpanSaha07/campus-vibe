# Local startup with Infisical

**Code as of:** `22d8a37`

Reviewed 2026-12-29 against the Infisical implementation on
`chore/infisical-local-dev`. The [wrap-up spec](../specs/2026-12-29-infisical-local-development.md)
and accepted [ADR-034](../decisions/ADR-034-local-secrets-through-native-infisical-cli.md)
record scope and decision status.
**Authors:** Codex. **State:** existing-volume startup, HTTP health and both Watch reload paths verified locally on 2026-12-29; local setup confirmed complete by Arpan.

Local startup retrieves one development snapshot from Infisical and passes it to
Docker Compose in memory. Database data and uploads stay in their shared volumes;
startup checks credentials without changing any role. Sign in and link the project
once, then use the same daily command. Arpan must import the existing local
credentials and verify the running app before removing the old secret file.

## Read before changing this

- [`scripts/dev.mjs`](../../scripts/dev.mjs) owns startup/teardown;
  [`scripts/lib/dev-secrets.mjs`](../../scripts/lib/dev-secrets.mjs) owns CLI
  loading, validation and child-process environments.
- The implementation scope and
  [spec](../specs/2026-12-29-infisical-local-development.md) require the native
  CLI, only dev /backend and /frontend, no SDK/new service and no changes to
  CI or the already-configured production Infisical Secret Syncs. Production
  uses `prod /backend` → SSM Parameter Store → Elastic Beanstalk and
  `prod /frontend` → Vercel Production, not this local script. See
  [ADR-034](../decisions/ADR-034-local-secrets-through-native-infisical-cli.md#production-secret-delivery-existing-confirmed-by-arpan).
- [`docker-compose.yml`](../../docker/docker-compose.yml) explicitly maps keys
  per service. Never replace those mappings with an export of every secret.
- All worktrees share project `docker`, `campusvibe-*` containers,
  `docker_db_data_pg18` and `docker_s3mock_data`. Starting/stopping one affects
  the others. Never reset shared data to fix a credential mismatch.
- Keep gitignore/dockerignore secret exclusions. Frontend Watch also excludes
  `.env` and `.env.*`, including nested files.

## Setup and migration

Install Node, Docker Desktop and the native Infisical CLI. Startup needs no host
JDK/Maven or root Node dependency. On Windows:

```powershell
winget install infisical
infisical.exe login
node scripts/dev.mjs --check-secrets
```

Use `infisical` on macOS/Linux. Windows startup invokes `infisical.exe` directly,
avoiding npm shims and PowerShell execution-policy problems. Reopen the terminal
after installation if needed. The checked-in non-secret `.infisical.yaml`
already links a normal clone/worktree to CampusVibe; no `init` is needed. If
the pointer is missing in an older checkout, run `infisical.exe init` once and
select CampusVibe. Older CLIs use `.infisical.json`. Personal login is stored
outside the repository and reused until it expires.

Arpan securely imports existing **local development** values into `dev /backend`
and `dev /frontend`. Backend keys belong in /backend; the frontend folder holds
only `API_INTERNAL_URL` and the three mapped `NEXT_PUBLIC_*` settings. Known keys
in the wrong folder fail validation; unknown/obsolete keys are not injected.
Preserve `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `JWT_SECRET` and
enabled integration settings exactly. For a brand-new database only, generate
one stable random hex password and one stable 64-character random hex JWT secret
in advance. Optional blank/unset keys retain their Compose defaults.
[`docker/.env.example`](../../docker/.env.example) is a key/default reference,
not a file to copy or a source of credentials.

The agent does not read or migrate the old `.env`. Startup does not load,
create, rewrite or delete it. After successful startup, Arpan verifies existing
events/users, uploads, sessions, integrations and both reload paths. Only then
should Arpan remove the old secret-bearing file. Never commit a token or secret
export. Docker users can still inspect container environments: runtime injection
removes workspace plaintext, not privileged Docker access.

## Commands and startup flow

| Command | Effect |
|---|---|
| `node scripts/dev.mjs` | Start, building only missing artifacts |
| `node scripts/dev.mjs --jar` | Rebuild the backend jar, then start |
| `node scripts/dev.mjs --rebuild` | Rebuild the jar and all images, then start |
| `node scripts/dev.mjs --check-secrets` | Validate both dev folders; no files, Docker or startup |
| `node scripts/dev.mjs --env-only` | Alias for `--check-secrets` |
| `node scripts/dev.mjs --stop` | Stop containers; keep containers and volumes |
| `node scripts/dev.mjs --down` | Remove containers/network; keep volumes |
| `node scripts/dev.mjs --help` | Offline usage |

Validation and teardown actions stand alone; invalid combinations/unknown flags
exit 1. Stop/down never call Infisical. They disable `.env` loading and supply
dummy required interpolation values only to the non-starting operation.

A normal start does these steps:

1. Retrieve and validate Infisical secrets before starting Docker or services.
2. Check `docker info`; launch Docker Desktop on Windows/macOS if needed and
   poll every three seconds for two minutes. Linux explains how to start Docker.
3. Resolve Compose config in memory and check published ports on `0.0.0.0` and
   `127.0.0.1`. Ports belonging to this project's containers are allowed.
4. Start/wait for `db`, then authenticate over TCP to hostname `db` from inside
   its container, matching the backend's network route. `pg_isready` does not
   authenticate (BUG-020), and loopback can use trust auth. A mismatch stops
   before jar/image/app startup; no role is changed and no volume removed.
5. Build a missing jar, or rebuild for `--jar`/`--rebuild`, using
   `maven:3.9.11-eclipse-temurin-25`. Mount `backend/` and named cache
   `campusvibe-maven-cache`; no Infisical/app keys enter Maven. Report stale
   existing jars without rebuilding. Linux returns `target/` ownership to
   the host user; Docker Desktop handles ownership itself.
6. Build images when no project containers exist, or for `--rebuild`.
7. Run Compose Watch in the foreground. Print readiness once
   `http://localhost:8080/actuator/health` and `http://localhost:3000` answer.
   Ctrl+C preserves Compose exit behavior; stop/down stops containers.

If Watch reports an exclusive project lock, another checkout is still watching
the same shared stack. Press Ctrl+C in that checkout's terminal before starting
this one. Startup reports the Compose failure rather than killing processes.

Frontend edits sync into `next dev`; dependency changes rebuild the image;
`next.config.ts` syncs/restarts. Backend Watch syncs/restarts the packaged jar,
so Java changes still need `--jar` or a manual Maven package.

## Why the environment is built this way

The native CLI runs through `spawnSync`, with repository-root cwd, a fixed
argument array, no shell, ignored stdin, captured stdout/stderr, a 1 MiB buffer
limit and a 30-second timeout. CLI 0.46.4 returns a JSON array with `key`/`value`
fields. The parser rejects malformed entries, hidden values, NULs, unexpected
paths and duplicate names. Errors never echo CLI output, JSON fragments, values
or resolved Compose configuration.

Each folder is fetched once per startup. Requests fix `--env=dev`,
`--path=/backend` or `--path=/frontend`, `--format=json`, `--silent`,
`--include-imports=false` and `--expand=false`. Imports/references cannot fetch
other environments; literal dollar signs stay unchanged. Personal profiles and
domain settings are supported; inherited service tokens and project-id
overrides are discarded. Missing setup, CLI, auth, network and required values
produce sanitized guidance. There is no auto-login/install or file/prod fallback.

Only keys already interpolated by Compose enter its dedicated environment.
Necessary OS/Docker transport variables are retained; stale shell app keys,
including absent optional keys and Windows case variants, are absent. Config,
port ownership, database checks, image builds and the separate Watch spawn all
receive the same snapshot. `COMPOSE_DISABLE_ENV_FILE=1` disables legacy/default
`.env` loading; `COMPOSE_ENV_FILES` is absent and project `docker` is fixed.
Restart the command to refresh; there is no background sync.

Validation requires a nonblank DB password and a JWT secret of at least 32 UTF-8
bytes. The profile must be dev, S3 must use S3Mock and its placeholder keys, and
frontend/API URLs must stay local. Database names cannot inject JDBC options.
Optional integrations retain their mappings/defaults. Frontend receives only
its existing four settings; backend secrets never become build arguments or
new `NEXT_PUBLIC_*` variables.

## Database recovery

On a TCP-check failure, restore the exact DB name/user/password in Infisical
dev /backend and restart. A stable JWT preserves sessions. Every worktree must use the
same values for the shared volume. Startup never runs `ALTER USER` and never
suggests deleting data as a password fix.

For a deliberate **local-only** rotation, first stop the app with `--stop`, then
start the existing local DB container and open psql:

```sh
docker start campusvibe-db
docker exec -it campusvibe-db sh -c 'exec psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
```

At the psql prompt, run `\password` without an argument to change the current
role. Enter the password through its hidden prompts, then `\q`. Securely update
the corresponding development value in Infisical and restart. The psql prompt
quotes passwords safely; never interpolate them into shell/SQL text or pass them
as arguments. Restore changed user/database names first, or review separate local
maintenance. Do not run this against a remote/production database.

### Moving local data from PostgreSQL 15

PostgreSQL 18 uses `docker_db_data_pg18`; old PostgreSQL 15 volume
`docker_db_data` remains untouched. This secret-source migration does not convert
that volume. Arrange a separate DB-only dump/restore before the backend first
runs on an empty PG18 database. The former plaintext-`.env` Compose restore
instructions are superseded; do not create a secret file or delete either
volume to make startup pass. Use Git Bash for binary dump redirection;
PowerShell 5.1 can corrupt it.

## Verification and remaining checks

`node --test scripts/dev*.test.mjs` checks the parser, validation, environment
isolation and the real entry point with mocked CLI/Docker. It covers punctuation,
multiline values, stale shell settings, existing `.env` avoidance, validation
aliases, jar/rebuild, readiness, Watch, Ctrl+C exit code and failure paths.

Set `CAMPUSVIBE_NATIVE_CLI_TEST=1` to opt into the installed-CLI contract test:
loopback dummy API, isolated home and dummy token. Set `CAMPUSVIBE_COMPOSE_TEST=1`
for installed-Compose interpolation/guard tests with dummy values and no daemon.
Neither exports real secrets. CI's existing `_docker.yml` still writes its
independent ephemeral test `.env` and checks missing-secret guards. Application
contracts and deployment workflows stay unchanged.

Real dev-folder values passed validation after login/init on 2026-12-29.
The authorized one-time local password rotation passed a negative test (dummy
wrong password rejected), a positive network login, and unchanged user/event
row counts. No shared Infisical value or data volume was changed.

Verified locally on 2026-12-29:

- `--rebuild` built the Maven jar and both images; plain startup reused the
  existing database with no local `.env` file. Both health URLs returned 200.
- A temporary dummy public file synced to the frontend and was removed again.
  Touching the packaged jar restarted the backend and health returned to 200.
- Frontend container checks confirmed the backend secret keys were absent.
  The configured S3Mock bucket listing returned 200 without printing objects.
- Ctrl+C stopped Watch; the approved restart succeeded and both URLs still
  returned 200. On this Windows CLI, the interrupted process exited 1, which
  the script propagated rather than normalizing.
- All 13 development-script tests passed, including native CLI/Compose tests
  with dummy values. Existing verification passed 54 hook cases and 9 PR-check
  tests; the documentation link checker passed. Full application CI was not run.

Fresh-volume startup is covered by mocks; shared data was never reset for a
test. Arpan confirmed local Infisical setup is complete on 2026-12-29, and the
additional migration-acceptance TODO has been removed.

### Windows host verification

Before host Maven verification, pause Compose Watch with Ctrl+C so it releases
the watched jar while Maven repackages it. Restart the dev command afterward;
the database and upload volumes stay intact. If Jest reports EPERM reading its
shared temporary cache, use a fresh TEMP/TMP directory for that verification
process. Both issues were resolved this way during pre-push checks: 533 frontend
tests and 289 backend unit tests passed, along with frontend lint, type checking,
production build and migration lint.

## Change log

- 2026-12-29: replace generated `.env` and automatic password resets with the
  supplied Infisical runtime design and TCP authentication. Arpan approved the
  existing two-folder layout instead of root and a one-time local password
  rotation. Keep daily commands; use the db network address to avoid trust auth.
- 2026-11-25: original Docker/Maven/Watch startup, verified locally.
