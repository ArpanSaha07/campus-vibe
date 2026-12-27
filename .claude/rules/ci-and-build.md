---
description: Workflows, git hooks, build scripts and the pom — what gates what, and which levers are exhausted
paths:
  - ".github/**"
  - ".githooks/**"
  - "scripts/**"
  - "backend/pom.xml"
  - "docker/**"
  - "backend/Dockerfile"
  - "frontend/Dockerfile"
---

# CI, hooks and the build

- **Tomcat CVEs: the parent-version lever is exhausted at 3.5.16.** Bump
  `<tomcat.version>` in `backend/pom.xml` instead, and re-check it on every
  parent bump. Spring Boot 4 is a framework migration, not a CVE remedy.
  (BUG-019, BUG-035, ADR-003)
- **Netty takes the same lever: `<netty.version>`, beside it.** Netty arrives
  only through the AWS SDK's async client, which nothing runs, so its
  advisories fail the gate for code that never executes. Pin, do not exclude,
  unless a second netty advisory fires or you are removing the async client on
  purpose — and verify the fixed version exists on Maven Central before pinning
  it. Drop both overrides once a parent catches up. (BUG-050, ADR-008)
- **Spring Framework CVEs have no lever at all on Boot 3.5.** 6.2.19 is the
  last free 6.2.x on Maven Central (later 6.2 fixes are commercial), so there
  is no `<spring-framework.version>` to point at, and a scanner's 6.2.x fixed
  version may not resolve. Check what the CVE needs before treating it as
  reachable here. The route is ADR-022: a `.trivyignore.yaml` entry scoped by
  id, `purl` and `expired_at`, never a bare id, and only with an ADR; then
  Spring Boot 4. Three entries exist, expiring **2026-12-31** — when they do the
  gate goes red by itself. Never move the date in place. (BUG-064, ADR-022, ADR-029)
- **Every Trivy call passes `--ignorefile`**, in `_docker.yml` (report, gate,
  class list) and in `trivy-weekly.yml`'s `scan()`. A call without it
  disagrees with the gate. (ADR-022)
- **Trivy's version lives only in `.github/actions/setup-trivy`.** Bump it
  there; never add a second install step or `TRIVY_VERSION` to a workflow,
  or the gate and the weekly scan drift apart.
- **The weekly scan (`trivy-weekly.yml`) scans `develop`, not `main`.** A
  failure there is routed exactly like a gate failure and fixed on `develop`.
  A green weekly run says nothing about `main` while a fix is unmerged. Its
  uploads must name `refs/heads/develop`, or the alerts land on `main`. Each
  target keeps its own SARIF `category` — reuse one and a clean scan closes
  another target's alerts.
- **Every Dockerfile directory needs its own `docker` entry in
  `.github/dependabot.yml`** — Dependabot does not recurse. `/deploy/eb`, the
  image production runs, had none until 2026-11-08, so its JRE base got no
  update PRs while `trivy-weekly.yml` scanned it.
- **The Elastic Beanstalk zip must use forward slashes in every entry name.**
  Windows PowerShell 5.1's `ZipFile.CreateFromDirectory` writes backslashes for
  anything below the root, and Linux unzip on the instance reads
  `.platform\nginx\conf.d\x.conf` as one oddly named file — the deploy succeeds
  and the config silently does nothing. `scripts/package-eb.mjs` builds entries
  one by one for this; check with `unzip -l` after changing it. Found
  2026-09-12, when the bundle first had a nested file.
- **`deploy-backend.yml` deploys production on every matching push to
  `main`.** Its `paths:` list is what the running backend is built from; a
  new input to the jar or the bundle (a file `package-eb.mjs` reads, a
  directory under `deploy/eb/`) must join it, or that change ships only with
  the next unrelated backend push. Its GitHub Environment is `Production`,
  capitalised, and the OIDC trust matches it case-sensitively; rename both
  together. Never name it `CI`. (ADR-028)
- **Actions are pinned to commit shas, not tags.** Keep the `# vX.Y.Z` comment
  beside the sha when bumping one, or the next reader cannot tell what moved.
- **Never add `-DskipTests`.** (BUG-002)
- **The backend JVM's locale and time zone are pinned in two places: the
  surefire and failsafe `argLine` in `backend/pom.xml`, and `JAVA_TOOL_OPTIONS`
  in `backend/Dockerfile`.** Docker shields only the running app; tests run in
  the host JVM, and this dev machine's is `fr_CA`. Keep the two `argLine`s
  identical, and do not drop `user.language.format`/`user.country.format` as
  redundant: Windows takes FORMAT from the region setting. A plugin that later
  sets `argLine` itself (JaCoCo, a Mockito agent) must be prepended with
  `@{argLine}`, or it silently replaces the pin. (BUG-001)
- **Every image CI pulls must pull anonymously from a registry that still
  publishes it.** quay.io stopped serving `minio/minio` and `minio/mc` without a
  login, and from 2026-09-30 to 2026-11-25 CI ran no ITs and never started the
  stack. The store is now `adobe/s3mock` from Docker Hub, pinned to one exact
  tag in `S3MockTestContainer` and `docker/docker-compose.yml`; bump both
  together. A local run can hide a dead image, because Docker uses its cache:
  the ITs passed here on a two-month-old MinIO image CI could no longer pull.
  Check a new image with an anonymous pull before trusting a green local run.
  (BUG-063, ADR-026)
- **`scripts/verify.mjs` mirrors `_frontend.yml`, `_backend.yml` and
  `_terraform.yml`** (the last since 2026-11-29; with no local binary it
  skips rather than fails, and CI still runs it). Change a
  workflow and the script together — the moment they drift, local green stops
  meaning CI green, which is the only thing the script is for.
- **Plain `node scripts/verify.mjs` scopes itself to committed work.** It picks
  components from `git diff origin/main...HEAD`, so uncommitted changes count
  for nothing: on 2026-09-16 it ran the frontend alone while the working tree
  held a new migration and nine changed ITs. Before a commit, run
  `verify.mjs --all` (with `--full` for backend work). The pre-push hook is
  unaffected, since by then the work is committed.
- **A property with no default must also reach `_database.yml`'s `migrate`
  `env:`.** That job boots the jar with no profile, so `application-test.yml`
  does not cover it; the push loop skips it (`run-migrate: false`) and
  `verify.mjs` never boots, so a miss fails only on a pull request. `806a1d0`
  dropped the `AWS_S3_BUCKET` default and blocked PR #51 this way. (BUG-052)
- **`verify.mjs`'s dead-port probe (59999 down to 59950) fails on Windows with
  Hyper-V**, which reserves those ports, so the script throws before the build and
  never reaches the backend. Run `--backend --full` and `--hooks` on their own, and
  build the frontend by hand with `API_INTERNAL_URL` on a port outside
  `netsh interface ipv4 show excludedportrange protocol=tcp`. A crash there is not
  a red check. (BUG-069)
- **The `hooks` component is the one deliberate exception to that mirror.**
  `guard-aws.test.mjs` asserts a `PreToolUse` hook, which only ever runs in a
  session on a developer's machine; a runner has none, so there is nothing for
  a CI job to assert. It is not drift and it does not want a workflow.
- **A PR's code-scanning alerts live under `refs/pull/N/merge`, never
  `refs/heads/<branch>`.** `codeql.yml` analyses pushes to `main` only, so a
  branch ref holds a stale analysis; querying it made `codeql-triage.yml`
  miss the one new alert on PR #74. Decide new versus pre-existing by alert
  number against `refs/heads/main`, not by a commit diff, and pass
  `tool_name=CodeQL` so Trivy's alerts stay out. (BUG-066)
- **`ci.yml` gates pull requests, `branch-checks.yml` is the fast push loop, and
  `_*.yml` are reusable workflows that are never triggered directly.**
- **`ci.yml` and `claude-code-review.yml` gate PRs into `main` and `develop`;
  `pr-checks.yml` and the review's spec step run on PRs into `develop` only.**
  `pr-checks.yml` (title, template, size) is warning-only by Arpan's decision:
  it never exits non-zero on a finding, never emits a check named `CI`, and is
  never made required while it only warns. Its logic is `scripts/pr-checks.mjs`;
  change the PR template and `pr-checks.test.mjs` together, since the template
  check recognises the template's own unchecked boxes. CodeQL still runs on
  PRs into `main` only. (spec 2026-11-23-teammate-pr-workflow)
- **Read a ruleset back after creating or editing it:** `gh api
  repos/{owner}/{repo}/rulesets/<id>` and check `conditions.ref_name.include`.
  `Protect develop branch` (27950932) was created 2026-11-23 with every rule
  right and an empty target list — active, and protecting nothing until the
  target was added that evening. The UI does not warn. (spec 2026-11-23-teammate-pr-workflow)
- **`--no-verify` is not a workflow.** `0357b78` went around the pre-push hook
  and put a backend that did not compile onto `develop`; CI found it minutes
  later, and clearing it took three more commits. If a hook is red, stop and
  ask. (BUG-036)
- **Hooks activate per clone:** `git config core.hooksPath .githooks` turns on
  all three — `pre-commit` (doc drift, advisory), `commit-msg` (semantic
  subjects, in pure `sh` so GUI clients honour it) and `pre-push`. Nothing here
  protects a colleague who has not run it.
- **The knowledge base lives in `docs/`; `.claude/` holds only what Claude
  Code executes.** Move a folder and its readers move in the same change:
  `check-links.mjs` `SCAN`, `check-docs.mjs` `DOCS_DIR` and `STATUS_PATH`,
  `session-context.mjs` `STATUS_PATH`, CODEOWNERS, and `docs-map.json`. A
  checker with a hard-coded root does not fail when the folder leaves — it
  checks less and reports clean: on 2026-11-23 `check-links.mjs` passed 83
  links in `.claude/` while 540 more in the moved folder were dead. Never
  edit a migration comment to follow a move; the checksum changes. (ADR-025)
