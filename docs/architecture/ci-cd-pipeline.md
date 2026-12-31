# CI/CD Pipeline — Implementation & Design Decisions

**Status:** 2026-08-16 · branch `develop` ·
**`main` is governed by the `Protect main` ruleset; the pipeline is a real merge
gate** · **one workflow deploys the backend (`deploy-backend.yml`, since 2026-12-05, unproved on GitHub); Vercel deploys the frontend, outside them.**
**Authors:** main session (pre-dates the agent team).
**Code as of:** `0e06fea` - migration counting, lint and immutable-file guards reviewed 2026-12-30; unrelated deployment history below was not re-verified.

**Review scope, 2026-12-29:** the local Compose/CI secret-source boundary was
reconciled with this unit; historical workflow descriptions were carried forward.

Prior review history: `04788e7` plus the uncommitted `deploy-backend.yml` — added 2026-12-05 with its own section under the file-by-file breakdown, the overview's CD sentence, the design-decisions row and improvement 8 rewritten; no other workflow changed. Before that, `e81df9e` — scheduled refresh 2026-12-03: re-read `ef35366..e81df9e` of the mapped paths, whose only change is the new `delete-staleness-branch.yml` (`cd45bda`), against its section under the file-by-file breakdown; the trigger, the merged-and-prefix-and-same-repo condition (`delete-staleness-branch.yml:33-36`), `contents: write`, the branch name through `env:` and the 422 handling (`:51-54`) match, and no other workflow, script or pin changed. Before that, `ef35366` — the Terraform checks ([spec](../specs/2026-11-29-terraform-ci-fmt-validate.md), [ADR-027](../decisions/ADR-027-infrastructure-as-code-with-terraform.md)), merged to `main` by PR #92, for the overview, the coarse-filtering exception, `ci.yml`, `branch-checks.yml`, `_terraform.yml` and `verify.mjs`, re-read 2026-11-30 at `7ec2397` plus the then-uncommitted checks, and re-checked the same day against the committed `5f8a937`, the only later commit to touch them: the `infra` filter, the job inside `ci-success`, the `branch-checks.yml` caller and `verify.mjs --terraform` match. Before that, `0edfd4b`, scheduled refresh 2026-11-30: re-read `0f4e1df..0edfd4b` of the mapped paths, whose changes are the Instagram import's `anthropic-java` dependency in `backend/pom.xml`, five `INSTAGRAM_*`/`ANTHROPIC_API_KEY` variables in `docker-compose.yml` and `.env.example`, and `images.qualities` in `next.config.ts`, now a bullet in the image section; no workflow, build step, image or pin changed, and the variables, like the `OPENAI_*` ones, are enumerated nowhere here. Before that, `0f4e1df` — scheduled refresh 2026-11-26: re-read `bb49c9e..0f4e1df` of the mapped paths, whose only commit is the S3Mock swap `2815585` (`_backend.yml`, `_docker.yml`, `_database.yml`, `docker-compose.yml`, `.env.example`), against the BUG-063 note and the `_backend.yml` and `_docker.yml` sections; they match, and the note now records PR #85's green run. Before that, `bb49c9e` plus the S3Mock swap, re-read 2026-11-25. Before that, `750f250` plus the uncommitted knowledge-base move
([ADR-025](../decisions/ADR-025-knowledge-base-lives-in-docs-claude-keeps-the-wiring.md)),
re-stamped 2026-11-23 without a content change: `check-links.mjs` now scans
`.claude/`, `docs/` and `CONTRIBUTING.md`, the checkers and CODEOWNERS read
`docs/`, and the workflows changed comments and the review prompt's spec path
only — this doc describes none of those paths. Before that, `8ee9db6` plus the uncommitted teammate PR workflow
([spec](../specs/2026-11-23-teammate-pr-workflow.md)) for the `Protect develop`
paragraph, the `ci.yml` trigger, and the `pr-checks.yml` and
`claude-code-review.yml` sections, re-read 2026-11-23; no other section was
re-read. Before that, `8c41f59` plus the uncommitted merge-ref fix for the
`codeql-triage.yml` section, re-read 2026-11-17; no other section was re-read.
Before that, `7909cea` plus the uncommitted weekly scan for the overview,
`_docker.yml` step 7, `trivy-weekly.yml` and `setup-trivy` sections, re-read
2026-11-07; no other section was re-read. Before that, `9116608` plus the
uncommitted ADR-022 exception for the
Trivy sections (`_docker.yml` step 7, `.trivyignore.yaml`, the BOM-pins
decision), re-read 2026-11-07. Before that,
`63d657f` plus the uncommitted BUG-063 stopgap for
`_backend.yml` and `_docker.yml`, re-read 2026-10-01 — see the note below; no
other section was re-read. Before that, `f7a4399` plus the uncommitted club page unit for the `images`
section — re-read 2026-09-16: `remotePatterns` moved from the `new URL()` form
to the object form ([BUG-060](../bugs/fixed_bugs.md#bug-060)). Before that,
`95418a1` plus the uncommitted planner backend unit for `docker/` — re-read 2026-09-16: compose and `.env.example` gained three `OPENAI_*` planner variables, which nothing here enumerates or tests; no workflow, build step or image changed. `081d7b3` for the paragraph on BOM pins under the Trivy gate —
`bfc3c02` plus the uncommitted `AWS_S3_BUCKET` line for the `migrate` paragraph
on required properties, 2026-09-14 ([BUG-052](../bugs/fixed_bugs.md#bug-052));
`backend/pom.xml` gained `<netty.version>` on 2026-09-11
([BUG-050](../bugs/fixed_bugs.md#bug-050)); no workflow changed. `12afebf` plus the uncommitted versioned `/media`
rewrites of 2026-09-15 for the `next.config.ts` sections (images, the `/media`
rewrite, CSP), before that `4d11778`; `1ba1b07` — trigger rework of 2026-08-16, plus the migration-lint
extraction of 2026-08-17 (`scripts/lint-migrations.mjs`, `_database.yml`,
`verify.mjs`) reconciled 2026-08-18, plus the `_docker.yml` smoke-test
assertion reconciled 2026-09-08 ([BUG-038](../bugs/fixed_bugs.md#bug-038)),
plus the `hooks` component of `verify.mjs` added 2026-09-08. Other sections are
unreviewed since 2026-08-16.

> **Resolved 2026-11-25 on `fix/integration-tests`, merged to `develop` by PR #85 — kept as a record.** From 2026-09-30
> quay.io stopped serving `minio/minio` and `minio/mc` without a login, every
> IT started MinIO, and the PR run lost 314 of 332 ITs while the stack job died
> at `compose up` ([BUG-063](../bugs/fixed_bugs.md#bug-063)). Both were commented out
> as `TEMP 2026-09-30`. The S3Mock swap
> ([ADR-026](../decisions/ADR-026-s3mock-replaces-minio.md)) restored both
> blocks together: `_backend.yml` honours `run-integration-tests` again, and
> `_docker.yml` starts the stack, waits on it, smoke-tests it and hands Trivy
> the running backend's image. The ITs and the stack passed locally on
> 2026-11-25, and PR #85's `CI` run on GitHub was green the same day, with
> `Backend / Build and test` and `Docker / Build images and run the stack` both
> passing.

> **Note, 2026-08-16.** The dated banner below is kept as a record of where the
> pipeline stood on 2026-08-07 and **parts of it have since been overtaken**:
> `main` is no longer unmergeable (29 PRs have merged), BUG-016 and BUG-017 were
> confirmed green on GitHub, and the fast/full tiering it refers to no longer
> exists. The current model is [The trigger
> model](#the-trigger-model-and-why-there-are-no-tiers-any-more). This banner has
> not otherwise been re-audited line by line.

> **Read this first.** The pipeline is **enforced**. As of 2026-08-07 `main`
> requires a pull request, requires branches to be up to date, and requires the
> single status check named **`CI`**. Direct pushes to `main` no longer land.
> This document stopped describing a proposal and started describing a gate.
>
> **The immediate consequence: `main` is currently unmergeable.**
> [BUG-001](../bugs/bugs.md#bug-001) fails in the full tier, the full tier
> runs on every pull request, and `CI` is required. Until BUG-001 is fixed or
> that one test method is quarantined, no PR can merge — including the nine open
> Dependabot PRs. That decision is now blocking rather than upcoming; see
> [Known gaps](#known-gaps-and-blockers).
>
> **Correction, 2026-08-07: this document said *nothing is deployed*, and that
> was wrong.** Vercel has been building the frontend through its GitHub
> integration all along — outside `ci.yml`, outside `ci-success`, and outside
> branch protection. It surfaced only when a Vercel preview build failed
> ([BUG-017](../bugs/fixed_bugs.md#bug-017)). **A frontend change can pass
> `CI` and still fail to deploy**, and until 2026-08-07 nothing in this
> repository said so. The gap that remains — no `vercel.json`, no record of the
> project's build settings or environment variables — is
> [BUG-018](../bugs/bugs.md#bug-018). What is still true: **these workflows**
> deploy nothing, and there is no AWS account, registry or backend deployment.
>
> **The full tier has now run twice and failed twice, one step further each
> time.** Run one timed out on `/actuator/health`, which did not exist because
> `spring-boot-starter-actuator` was never a dependency
> ([BUG-015](../bugs/fixed_bugs.md#bug-015)). Run two cleared that, ran the
> whole Docker stack, and failed on the Trivy gate with three fixable CRITICALs
> ([BUG-016](../bugs/fixed_bugs.md#bug-016)) — one of which turned out to be
> an actual vulnerable runtime dependency shipping to browsers, and one of which
> was a build-time package that was only in the image because the production
> stage copied the entire `node_modules`. **Exactly the class of defect these
> jobs exist to catch** — no unit test could have found either, because nothing
> else in the repo builds the shipping artifact and looks inside it. Both are
> fixed and verified locally, but **neither is yet re-run on GitHub**; the first
> PR under branch protection is what confirms them.

## In one paragraph

Every pull request into `main` runs an automated check suite on GitHub's servers,
and as of 2026-08-07 that suite **must pass before anything can merge** — you
cannot push to `main` directly, and a broken build is stopped by a machine rather
than caught after the fact. As of 2026-08-16 each commit is tested **once**: a
push to a working branch gets a fast, scoped run from `branch-checks.yml`, a pull
request gets everything from `ci.yml`, and a branch that already has an open PR
skips the push run rather than doing both. Nothing runs after a merge to main,
because the ruleset's up-to-date requirement makes that provably redundant.
**One workflow deploys**: since 2026-12-05 a push to `main` that touches the
backend builds it and ships it to Elastic Beanstalk (`deploy-backend.yml`,
[ADR-028](../decisions/ADR-028-backend-deploys-as-a-ci-built-source-bundle.md)).
The frontend is not deployed from here:
**Vercel builds and previews the frontend on its own**, triggered by GitHub
rather than by anything here, so it can fail on a commit this suite calls green.
It has already paid for itself several times over:
three dependency upgrades that break the frontend build, a missing health
endpoint that would have left any deployment platform unable to tell whether the
app had started, and a vulnerable slider library that was shipping to every
visitor's browser alongside an entire build toolchain nobody meant to deploy.

## Read this before you change anything here

- **`.github/workflows/ci.yml`** is the only file with real triggers. Everything
  named `_*.yml` is a reusable workflow that runs only when `ci.yml` calls it.
- **Do not add a `push:` trigger back to `ci.yml`.** Branch pushes are covered by
  `branch-checks.yml`, on purpose and under a different check name — a second run
  emitting `CI` could satisfy the merge gate having skipped the expensive jobs.
  See [The trigger model](#the-trigger-model-two-workflows-two-check-names).
  `codeql.yml` is the one deliberate exception to the no-`push` rule; its main
  run is the code-scanning baseline, not a duplicate.
- **Nothing outside `ci.yml` may define a job whose display name is `CI`.**
  `grep -rn "name: CI$" .github/workflows/` should return exactly one line.
- **`ci-success` is load-bearing, and now literally so.** It is the required
  status check on `main`, it runs `if: always()`, and it treats `skipped` as a
  pass. That is what lets job-level path filtering coexist with branch
  protection. **Its display name `CI` is wired into a repository setting that is
  not in this repo** — renaming the job, or changing its `if:` condition, breaks
  merging repo-wide and the fix is in GitHub settings, not in a commit.
- **The invariant that is easy to break:** the backend test suite runs on H2 with
  `flyway.enabled: false`, so it never executes the migration files. Only
  `_database.yml` does. Deleting that job means schema drift ships silently.
- Bound by [`database-lifecycle/SKILL.md`](../../.claude/skills/database-lifecycle/SKILL.md)
  for anything touching migrations, and by the root `.dockerignore`, which both
  Dockerfiles depend on because compose sets `context: ..`.
- Open defects and priorities: [`bugs.md`](../bugs/bugs.md) ·
  [`todo.md`](../TODO/todo.md).

---

## Overview

The workflow files under `.github/workflows/`, one composite action under
`.github/actions/` (since 2026-11-07), plus `.github/dependabot.yml`, and
`.dockerignore`, `.gitleaksignore` and `.trivyignore.yaml` at the repo root.
CD is one workflow, `deploy-backend.yml`, with no registry and no stored cloud credential: it assumes an AWS role through GitHub OIDC.

The whole design turns on one constraint. The goal was branch protection on
`main` — a rule that blocks a merge until CI passes — and since 2026-08-07 it is
in force. GitHub implements that by requiring a named status check. But work
here is component-scoped: a frontend-only PR has no reason to spend twelve
minutes booting Postgres. Those two requirements conflict in the obvious layout,
and the conflict is what the architecture exists to resolve. That resolution is
no longer theoretical — it is what every merge now depends on.

The resolution: **one workflow, filtering at the job level, behind a gate job
that always reports.**

```
ci.yml            on: pull_request → main | merge_group | workflow_dispatch
│                 THE MERGE GATE. Everything, unfiltered.
├─ changes            did anything that is not documentation change?
├─ secret-scan    →   _secret-scan.yml
├─ backend        →   _backend.yml   ┐
├─ frontend       →   _frontend.yml  │ all four, in parallel,
├─ database       →   _database.yml  │ unless the change is docs-only
├─ docker         →   _docker.yml    ┘
├─ terraform      →   _terraform.yml   only when infra/terraform/** changed
└─ ci-success  ← named `CI`. THE required check. Require this and nothing else.

branch-checks.yml on: push, branches-ignore main / dependabot / merge queue
│                 THE ITERATION LOOP. Fast, scoped, never gates anything.
├─ should-run         open PR for this branch? then skip — ci.yml has it
├─ secret-scan    →   _secret-scan.yml
├─ backend        →   _backend.yml   (run-integration-tests: false)
├─ frontend       →   _frontend.yml
├─ database       →   _database.yml  (run-migrate: false)
└─ terraform      →   _terraform.yml

codeql.yml        standalone, on main + PR + weekly. NOT part of the gate.
trivy-weekly.yml  standalone, Mondays 08:00 UTC, scans develop. NOT the gate.
```

### Why path filtering is coarse

Until 2026-08-16 each component had its own globs: `backend/**` ran the backend
job, `frontend/**` ran the frontend job. That asks the question the fragile way
round. Per-component globs are a **hand-written dependency graph**, and an
incomplete one does not fail — it skips a job and reports green. A CI system can
survive almost any defect except silently not running.

Inverted, the burden moves from *prove this component is affected* to *prove
nothing is affected*, and the only list to maintain is of paths that provably
cannot influence a build (`**/*.md`, `.claude/**`, `.vscode/**`, `LICENSE`,
`.gitattributes`). Anything not on that list runs everything, so forgetting to
update it costs minutes rather than coverage. The `decide` step tests
`!= 'false'` rather than `== 'true'`, so an empty or unexpected filter output
also runs everything.

Two things make this affordable, and if either stops being true it is worth
revisiting: the repository is **public**, so Actions minutes are free, and CI
runs **once per PR**. Under the old push-triggered pipeline this would have been
roughly twelve minutes per commit, and nobody reads a CI system that slow. The
jobs run in parallel, so a code PR costs the slowest job rather than their sum.

**What this does not fix**, and is worth knowing before assuming it did: running
the frontend job on a backend change would never have caught API drift, because
the frontend has no compile-time knowledge of the backend's types. That gap is
closed separately by the contract test — see
[`contracts/api-dto-fields.json`](#contractsapi-dto-fieldsjson--the-api-contract).

**The one exception: the Terraform job** (Arpan, 2026-11-29). It runs on its own
`infra` filter (`infra/terraform/**` and `_terraform.yml`), not on `code`. The
objection above, that an incomplete glob skips a job and reports green, does not
bite here because the Terraform root reads nothing outside its own directory: no
modules, no `file()` of another path. The day one is added, the `infra` filter
has to widen with it, and the comment on the job in `ci.yml` says so. Running it
on every code PR instead would buy nothing: a backend change cannot make
`infra/terraform/` misformatted or invalid.

### The trigger model: two workflows, two check names

GitHub fires `push` *and* `pull_request` for the same commit, so when both live
in one workflow every commit on a branch with an open PR is tested twice, and
again after the merge. Measured over twenty CI runs on 2026-08-16: **12 commits
ran twice, one ran three times.** Dependabot was hit hardest, because it pushes a
branch and opens a PR — five ecosystems, weekly.

The first fix was to delete `push` from `ci.yml`. That stopped the duplication
and overshot: a branch with no PR then ran **nothing at all**, which is how a
push to `ci/github-actions` sailed through untested. Branch pushes are now
handled by `branch-checks.yml`.

**Why a second workflow and not a `push:` trigger on `ci.yml` — this is the part
worth understanding before changing any of it.** A required status check is
matched by **name**. `ci.yml` emits `CI`, the single context the ruleset
requires. If a push-triggered run also emitted `CI`, two runs would produce that
context on one commit, and the run that satisfies the gate could be the push run
— which deliberately skips the integration suites, the real Flyway migration and
the whole Docker stack. A green gate on an untested merge is the worst outcome
available here. Separate workflow, separate check name, no ambiguity: **nothing
outside `ci.yml` may ever be named `CI`.**

**How the double run stays dead.** `branch-checks.yml`'s first job asks whether
the branch already has an open PR (`gh pr list --head`) and skips everything if
so, because `ci.yml` is already testing that commit more thoroughly. The branch
name reaches that script through `env`, never `${{ }}` interpolation — a branch
name is chosen by whoever pushes — and the lookup fails **open**, so an API
hiccup runs the checks rather than skipping them.

**Tiering came back, renamed.** `_backend.yml` takes `run-integration-tests` and
`_database.yml` takes `run-migrate`, both defaulting to **true** so a caller that
forgets one gets more testing rather than less. These are the `full-tier` input
under a better name: `full-tier` described *which CI tier the caller was in*,
which is why it read as meaningless the moment the tiers were rearranged; the new
names describe what the flag actually does.

**`main` is governed by the `Protect main` ruleset** (repository ruleset id
`20558306`, active, targeting `~DEFAULT_BRANCH`). Note that rulesets do **not**
answer on the classic `/branches/main/protection` endpoint — that returns 404
here, which reads as *unprotected* if you do not know to look at
`/repos/{owner}/{repo}/rulesets`. It enforces:

| Rule | Effect |
|---|---|
| `pull_request` | No direct pushes to main; 0 approvals required (solo repo) |
| `required_status_checks` | Exactly one context: **`CI`** — the `ci-success` job |
| `strict_required_status_checks_policy: true` | The PR branch must be up to date with main before merging |
| `deletion` | main cannot be deleted |
| `non_fast_forward` | main cannot be force-pushed |

**The strict policy is why no CI runs on main, and this is the load-bearing
sentence in this section.** Because a PR branch must be current with main before
it can merge, what the PR tested *is* the merge result — a main run would
re-prove the same commit seconds later. If `strict_required_status_checks_policy`
is ever turned off, that reasoning dies and `push: branches: [main]` has to come
back. Do not restore it before then thinking it is a gap; it is not.

**`develop` is governed by the `Protect develop branch` ruleset** (id
`27950932`, active, created by Arpan 2026-11-23). Read back through
`/repos/{owner}/{repo}/rulesets/27950932` the same day, every rule below matched,
but `conditions.ref_name.include` was empty — the ruleset targeted no branch
and protected nothing. Arpan added `refs/heads/develop` that evening, confirmed
by read-back (`updated_at` 20:20 -05:00). Read a ruleset back after any edit;
an empty target list is silent in the UI. A teammate's PRs target `develop` and `develop` to `main` is Arpan's
release PR ([spec](../specs/2026-11-23-teammate-pr-workflow.md)), so
`ci.yml` and `claude-code-review.yml` now run on PRs into `develop` too.

| Setting | Value | Why |
|---|---|---|
| Target | `refs/heads/develop` | |
| Enforcement | Active | |
| Bypass list | Repository admin role (Arpan), *always* | GitHub never lets an author approve their own PR; without the bypass, the approval rule blocks Arpan's own PRs into `develop` |
| `pull_request` | 1 approval · require review from Code Owners · dismiss stale approvals on push · require approval of the most recent push · require conversation resolution · merge methods `merge` and `squash` | The teammate cannot merge, or slip a commit in after approval; squash for feature PRs, merge for syncing `main` into `develop` |
| `required_status_checks` | Exactly one context: **`CI`** | Same rule as `main`: never the component jobs, never `PR checks` |
| `strict_required_status_checks_policy: true` | On (Arpan, 2026-11-23) | Keeps the *no CI after merge* reasoning above true for `develop` |
| `deletion`, `non_fast_forward` | On | |

`PR checks` (`pr-checks.yml`: title, template, size) is **not** required and
must not be while it only warns. `.github/CODEOWNERS` takes effect for PRs
into `develop` once it is on `develop`, and the PR template only once it is on
`main` — GitHub reads templates from the default branch.

**What this costs.** While a PR is open, every push to that branch runs the
**full** suite through `pull_request: synchronize`, not the fast one. That is
inherent rather than chosen: the required `CI` check has to exist on the head
SHA, so each new commit must be re-gated. `branch-checks.yml` therefore helps
before the PR is opened, which is most of a branch's life if PRs are opened when
work is ready rather than left open for days. The concurrency group cancels
superseded PR runs, so a burst of pushes collapses to one full run.

The integration suites, the real migration and the Docker stack still first run
at the PR. `scripts/verify.mjs` via `.githooks/pre-push` remains the only check
that runs *before* the push — and it needs `git config core.hooksPath .githooks`
in each clone, which is a local setting and cannot be committed.

---

## File-by-file breakdown

### `.github/workflows/ci.yml` — the orchestrator

The only workflow with real triggers. Everything named `_*.yml` is reusable and
fires only when this file calls it.

Concurrency is keyed on the PR number, so a rapid series of pushes leaves one
run rather than a queue of superseded ones. `cancel-in-progress` is restricted to
`pull_request`: a merge-queue run is gating a specific merge, and cancelling it
fails that merge.

**Job `changes`** answers one question: did anything that is not documentation
change? Its output is `code`. A second output, `infra`, added 2026-11-29, asks
the narrower question of whether `infra/terraform/**` or `_terraform.yml`
changed, and fails open the same way (`all=true` or an output that is not
`false` both give `true`).

- Step `force` detects the two events where change detection cannot be trusted —
  `workflow_dispatch` and `merge_group`, neither of which gives paths-filter a
  base commit to diff against. Either sets `all=true` and everything runs. (It
  used to also handle a branch's first push, whose `github.event.before` is all
  zeros; that case left with the `push` trigger.)
- Step `filter` runs `dorny/paths-filter` with one inverted filter — `'**'` minus
  the inert paths — skipped entirely when `all=true`. On `pull_request` it diffs
  against the base branch, which always exists.
- Step `decide` writes the result with `tee -a "$GITHUB_OUTPUT"` so the decision
  is visible in the log rather than silently piped away, and prints which of the
  two outcomes it chose.

**Job `secret-scan`** checks out with `fetch-depth: 0`, installs a **pinned**
gitleaks binary and runs `gitleaks git . --redact --verbose --no-banner`. Runs on
every change regardless of which paths were touched — a leaked credential is the
one failure a follow-up commit cannot undo.

The version was previously resolved from the GitHub releases API at run time, on
the reasoning that a stale tag could never break the pipeline. That was reversed
on 2026-08-16: the step pipes a downloaded tarball into `sudo tar` inside a job
holding repository credentials, so whatever upstream published minutes earlier
would execute as root, unreviewed. Availability was the wrong thing to optimise
there. Dependabot does not watch raw downloads, so `GITLEAKS_VERSION` is bumped
by hand.

**Job `ci-success`**, display name `CI`. The load-bearing piece:

```yaml
if: always()
needs: [changes, secret-scan, backend, frontend, database, docker, terraform]
steps:
  - name: Fail if any component failed or was cancelled
    if: contains(needs.*.result, 'failure') || contains(needs.*.result, 'cancelled')
    run: exit 1
```

`always()` makes it report even when every component skipped. The failure test
counts only `failure` and `cancelled`, so `skipped` passes. That combination is
exactly what lets job-level path filtering coexist with branch protection. A
preceding step prints every component's result, so the log answers *why did
nothing run* without opening the job graph.

### `.github/workflows/branch-checks.yml` — the iteration loop

Triggers on `push` with `branches-ignore: [main, 'dependabot/**',
'gh-readonly-queue/**']`. Three exclusions, three different reasons: `main`
because the merge result was already tested, `dependabot/**` because Dependabot
opens a PR in the same breath so branch checks there are always superseded, and
the queue branches because `ci.yml` covers them via `merge_group`.

**Job `should-run`** is the whole point of the file. It asks
`gh pr list --head "$BRANCH" --state open` and, if the branch has a PR, sets
`skip=true` so every later job is skipped — `ci.yml` is already testing that
commit more thoroughly. Then it path-filters per component, restoring the
scoping that `ci.yml` deliberately does not use.

Per-component globs are fragile: an incomplete one skips a job and reports green.
That is unacceptable on a merge gate and fine here, because the PR runs
everything unfiltered regardless — the worst a wrong glob costs on a branch is
later feedback, never a missed failure. This is the same trade-off read two ways,
and the reason the two workflows filter differently.

Two safety details worth keeping: the branch name reaches the shell through
`env` rather than `${{ }}` interpolation (a branch name is attacker-chosen), and
the PR lookup ends in `|| echo 0` so an API failure runs the checks instead of
skipping them.

Calls `_backend.yml` with `run-integration-tests: false` and `_database.yml` with
`run-migrate: false`, and `_terraform.yml` as the PR does, since it is already
under a minute. Never calls `_docker.yml`. Nothing here may be named `CI`.

### `.github/workflows/_secret-scan.yml`

Extracted from `ci.yml` on 2026-08-16 when `branch-checks.yml` needed the same
scan. Copying it would have put the pinned gitleaks version in two files, and the
copy nobody edits is the one that rots — a stale scanner in the job whose entire
purpose is catching the one mistake a follow-up commit cannot undo.

Unscoped in both callers: a credential can be committed to any file, so filtering
it by component would be filtering the wrong thing.

### `.github/workflows/_backend.yml`

`workflow_call` with one optional input, `run-integration-tests` (default
**true**). JDK 25 temurin, `cache: maven`, 20-minute timeout. True runs
`./mvnw -B verify`; false adds `-DskipITs`, dropping only the failsafe classes.
The jar is packaged either way, so downstream jobs are unaffected.

Defaulting to true matters: `ci.yml` calls this with no arguments, so a caller
that forgets the input gets more testing rather than less.

The check is an `if` in bash, not a GitHub expression, and that is not style. An
empty string is falsy in GitHub expressions, so the tempting
`inputs.run-integration-tests && '' || '-DskipITs'` evaluates wrong in the *true*
branch and silently skips the suites it meant to run.

This input existed as `full-tier`, was deleted on 2026-08-16 when `ci.yml`
stopped triggering on push, and returned hours later with `branch-checks.yml`.
The name changed on the way back because `full-tier` described which CI tier the
caller was in — a policy — so it read as meaningless the moment the tiers moved.

Test reports upload `if: always()`; the jar uploads with
`if-no-files-found: error`.

### `.github/workflows/_frontend.yml`

Node **24**, matching `frontend/Dockerfile`. `npm ci` → lint → type-check →
`npm test -- --ci` → `npm run build`. Never had a tier — the whole job is under
two minutes, so there was never anything worth deferring.

Every step carries `if: '!cancelled()'`, so one push reports every problem at
once instead of one per re-run.

Lint has been **blocking since 2026-08-05**. The build step sets
`NEXT_PUBLIC_API_URL` and an empty `NEXT_PUBLIC_GOOGLE_CLIENT_ID` only so the
build is deterministic in CI; the real Docker build passes them as build args
(BUG-004).

### `.github/workflows/_terraform.yml`

Added 2026-11-29 ([spec](../specs/2026-11-29-terraform-ci-fmt-validate.md)).
One job, `Terraform fmt and validate`, in `infra/terraform`: `fmt -check
-recursive -diff`, then `init -backend=false -lockfile=readonly`, then
`validate`.

**It touches no AWS, and that is the design, not a stage.** `-backend=false`
means the S3 state bucket is never contacted, so the job has no secret, no
`id-token: write` and no credential, only `contents: read`. That is what lets it
run on a fork's PR in a public repository. `plan` needs an OIDC role and a rule
for what a public log may print ([ADR-027](../decisions/ADR-027-infrastructure-as-code-with-terraform.md)),
so it is a separate item in `todo.md`; applies are Arpan's and never in CI.

- **`-lockfile=readonly`** makes init fail instead of quietly adding hashes. A
  lock file regenerated on one platform only would otherwise pass here while
  disagreeing with what is committed. The lock file carries `linux_amd64`,
  `windows_amd64` and both darwin hashes for this reason.
- **The version, 1.17.2, is pinned in `TERRAFORM_VERSION`**, its one home in
  CI, as `setup-trivy` is for Trivy. `versions.tf` only requires `>= 1.10.0`;
  the pin is what CI actually runs. Bumped by hand, like the gitleaks version.
- **`hashicorp/setup-terraform` is pinned to a commit sha**, like every action
  here, with `terraform_wrapper: false`: the wrapper re-prints stdout as step
  outputs nothing reads, and plain output keeps the log identical to a local run.

### `scripts/verify.mjs` + `.githooks/pre-push` — the same checks, before the push

Added 2026-08-14, after two consecutive pushes broke the Frontend job for two
different reasons: the checks were never run (BUG-026), and then the checks were
run and passed in an environment CI does not have (BUG-027).

The second is the one worth understanding. `/clubs` prerendered at build time
and needed a live backend; the dev machine had one on `:8080`, so the build
passed locally and failed on a runner that has none. **Running the same commands
is not enough — the environment has to match too.**

So the build step points `API_INTERNAL_URL` at a **closed port**, chosen by
bind-testing rather than hardcoded (a port that happened to be occupied would
let the build fetch something and pass). Any route that fetches during
`next build` then fails exactly as it does on a runner. `.next` is cleared first,
because BUG-021 was a stale Turbopack cache serving pre-edit output, and a check
that trusts that cache can repeat it.

```bash
git config core.hooksPath .githooks   # once per clone, activates the hook
cd frontend && npm run verify         # or run it directly any time
```

The hook scopes work the way `ci.yml` does — only changed components, and
**fail open** when there is no base to diff against. Bypass with
`git push --no-verify`.

It matters more than it used to. Since CI stopped triggering on `push`, this is
the only thing standing between an edit and the pull request. It still skips the
backend integration suites by default, which is the right trade for an iteration
loop; `node scripts/verify.mjs --all --full` runs them before opening a PR.

Backend runs through the same script, which resolves `JAVA_HOME` itself (no JDK
is on `PATH` on the dev machine) and reads the exit code from the process rather
than through a pipe — a piped `mvnw` reports the exit status of `tail`, which is
how a failed build once looked green.

A third component was added 2026-09-08: `hooks`, which runs
`scripts/hooks/guard-aws.test.mjs`. It is the **one step here that mirrors no
workflow, deliberately**. A `PreToolUse` hook guards an agent session on a
developer's machine; a runner has no session, so there is nothing for a CI job
to assert against — this is not local/CI drift to be reconciled, and the
closing summary line says so rather than claiming CI would report the same. It
is selected when `scripts/hooks/`, `.claude/settings.json` or the rule a hook
enforces changes, because a hook and its rule are one unit: `guard-aws.mjs` is
only correct with respect to what `rules/aws-handling.md` claims. It runs first,
on the migration lint's argument — milliseconds, no toolchain, gates nothing.
Worth the cost because the failure is silent: a hook that stops refusing does
not error, the session simply proceeds, and the first sign is an AWS operation
that should have been blocked.

A fourth component was added 2026-11-29: the Terraform checks (`--terraform`,
also in `--all`), selected when `infra/terraform/` or `_terraform.yml` changes.
They are the same three commands as `_terraform.yml`, with two local
differences. Init writes to a throwaway `TF_DATA_DIR` in the OS temp directory,
so it never re-initialises `infra/terraform/.terraform`, which is set up against
the real S3 backend for `plan`. And a machine with no binary (on `PATH`, or at
the winget install path the script also probes) gets a *skip* line, not a
failure: a frontend contributor should not need Terraform to push, and CI still
runs the check.

The backend tier starts with **migration lint**, ahead of the JDK check so it
still runs on a machine with no Java, and a failure there skips the Maven build
entirely. That gate is deliberate: a failing migration lint is always a hard
blocker and always a one-line fix, so spending a Maven build to reach the same
answer buys nothing.

**This does not replace CI.** It runs on one developer's machine, in one
timezone and locale, with whatever is cached; CI remains the arbiter. It exists
so the obvious failures are found in the terminal that caused them.

### `.github/workflows/_database.yml`

Exists separately from the backend job, though **the original reason has since
been half dissolved and this section said otherwise until 2026-08-18.** As
written, it claimed the backend suite ran entirely on in-memory H2 with
`flyway.enabled: false`, so the migration files were never executed by any test.
That is now true only of the fast `*Test` surefire suites. Since 2026-08-17 the
`*IT` failsafe suites run against a real `pgvector/pgvector:pg18` container with
Flyway enabled and `ddl-auto: validate` (`application-it.yml`,
`PostgresTestContainer`), so the migrations *do* run, in order, on every
integration-test run, and an entity that drifts from a migration fails a test.

What still justifies a separate job is the part the suites cannot do: this one
boots the **packaged jar** twice, which is the only check that a migration
applies to an empty schema *and* re-applies cleanly to a populated one. The test
containers start empty every time and never exercise the second boot, where a
checksum mismatch or a non-idempotent migration actually shows up.

Two jobs, split so the cheap one fails first:

- **`lint-migrations`** — no database, seconds. Enforces
  `V<n>__<snake_case>.sql` or `.java`, rejects duplicate version numbers and
  real-looking email addresses, rejects password/secret/api-key/token literals,
  and warns on `INSERT INTO users`. It runs first so a bad filename fails in
  seconds rather than after a Maven build and a Postgres container.

  Since 2026-08-17 the rules live in **`scripts/lint-migrations.mjs`** and the
  workflow is one line calling it, rather than the inline shell it used to be.
  That was not tidying: as inline shell the check could only ever fail on
  GitHub, minutes after a push, against the one artifact that is expensive to
  amend — a migration is immutable once applied, so a late fix means a new
  migration rather than an edit. `verify.mjs` now runs the same script, so the
  local check and CI cannot drift apart. Node rather than shell so it behaves
  identically on Windows, and it tests per match rather than per line, so a line
  carrying both an allowed placeholder and a real address still fails.
- **`migrate`** — boots the packaged jar twice against a
  `pgvector/pgvector:pg18` service container.

The double boot is the important part. First boot on an empty schema applies
every migration; because `application.yml` sets `ddl-auto: validate`, a
successful start **also** proves the JPA entities still match the migrated
schema. Then `flyway_schema_history` is compared against the file count. The
second boot proves migrations are not re-applied and that SQL checksums still
match. Java migrations do not have a Flyway checksum unless they implement one.
Both source locations are protected by the shared-file guard.

Since the event-slug change on 2026-12-30, the count includes SQL migrations in
`backend/src/main/resources/db/migrations` and Java migrations in
`backend/src/main/java/db/migrations` (`.github/workflows/_database.yml:199`).
Both compile/package into the same configured Flyway location. Filename lint
checks a single version namespace across both source directories
(`scripts/lint-migrations.mjs:73`); the migration guard also refuses cross-language
version collisions and changes to files already on shared refs
(`scripts/hooks/guard-migrations.mjs:100`). V54 is Java so the slug backfill uses
Java normalization without adding a PostgreSQL extension. Never reuse its version
for a SQL migration.

Both boots wait on `/actuator/health` reporting `UP`, which requires
`spring-boot-starter-actuator` on the backend classpath — see
[BUG-015](../bugs/fixed_bugs.md#bug-015) for what happens when it is missing.
On timeout the step prints the last HTTP status, because a connection refusal
(`000`) and a served-but-absent endpoint (`404` or `500`) mean entirely
different things and previously produced the same message.

**The job's `env:` must satisfy every property that has no default**, because it
boots the jar with no profile — unlike the IT suites, which get `application-test.yml`
or name properties inline. Today that is the datasource, `JWT_SECRET` and, since
2026-09-14, `AWS_S3_BUCKET` (`campusvibe-ci`, a name nothing calls: the job
never touches S3, so it has no S3Mock service). `806a1d0` removed that bucket's
default and missed this block, and nothing caught it for three days: the push
loop passes `run-migrate: false`, and `verify.mjs` never boots the jar, so the
omission could only fail on a pull request — PR #51
([BUG-052](../bugs/fixed_bugs.md#bug-052)).

### `.github/workflows/_docker.yml`

The most expensive job, and the only place that exercises the Dockerfiles, the
compose wiring and container-to-container networking. Affordable now that CI
runs once per PR rather than on every push.

**Local secret-source boundary, 2026-12-29.** Local startup now reads Infisical
`dev /backend` and `/frontend` and disables `.env` loading for its own child
processes (`scripts/lib/dev-secrets.mjs:104`, `scripts/dev.mjs:418`). This workflow
still creates its independent ephemeral test `.env`; the missing-secret guards
and all CI/deployment authentication remain unchanged. Compose retains explicit
per-service environment mappings, and its DB health probe now quotes the
container's own user/database variables. The installed-Compose dummy test covers
both local env-file suppression and the preserved CI file-based behavior.
See [local startup](dev-script.md) and accepted
[ADR-034](../decisions/ADR-034-local-secrets-through-native-infisical-cli.md).

**Production secret-source boundary, 2026-12-29 (existing configuration confirmed
by Arpan).** Infisical `prod /backend` automatically syncs to encrypted AWS SSM
Parameter Store parameters under `/campusvibe/prod/backend/<KEY>` in
`ca-central-1`. Elastic Beanstalk maps parameter ARNs to environment variable
names; the OIDC deployment workflow builds and deploys the jar, not secrets.
The production frontend consumes the Infisical `prod /frontend` → Vercel
Production Secret Sync through Vercel's ordinary deployment environment.
Secret Sync updates the destination stores, not running application instances;
when values change, redeploy/refresh EB (add ARN mappings for new keys) and
redeploy Vercel as applicable. Neither workflow needs personal CLI login or
production secret values. An automated refresh-on-sync workflow is not part of
this implementation.

In order:

1. **Assert compose refuses to start without secrets.** Runs before `.env` is
   written and expects `docker compose config` to *fail*, mentioning
   `POSTGRES_PASSWORD` or `JWT_SECRET`. This guards the `:?` fail-fast markers;
   a regression would let an environment start with no JWT secret.
2. Build the jar (`./mvnw -B -DskipTests -DskipITs package`) — `backend/Dockerfile`
   COPYs `backend/target/campusvibe-*.jar` rather than building in-image.
3. Generate `docker/.env` with a throwaway password and
   `JWT_SECRET=$(openssl rand -hex 32)`.
4. `docker compose build` then `up -d`. Health is awaited **per service** rather
   than with `--wait`, because `--wait` masks which service failed. The backend
   wait polls `/actuator/health` on the **published port** (see
   [BUG-015](../bugs/fixed_bugs.md#bug-015)), reports the last HTTP status on
   timeout, and bails out early with container logs if `campusvibe-backend` has
   stopped running — a crash-loop and a missing endpoint used to be
   indistinguishable, and both cost the full 200-second wait.

   The compose file now gives the backend its own `healthcheck`, so this step
   could inspect container health instead. It deliberately does not: the compose
   probe runs *inside* the container, so an HTTP poll from the runner is the
   only thing that also proves the `8080:8080` mapping works. Container health
   is printed alongside the HTTP status on timeout, which separates a broken
   application from a broken port publish.

   One side effect: because `frontend.depends_on.backend` is now
   `condition: service_healthy`, `up -d` itself blocks until the backend is
   healthy and fails outright if it never is. That moves the failure earlier and
   makes it clearer, and the `if: failure()` log dump still runs.
5. Smoke-test the API: `/ping`; `/api/v1/clubs` asserted **non-empty** rather
   than a fixed count, which proves the backend reached Postgres over the compose
   network rather than merely starting; club search; and a protected route that
   must return 401 or 403 unauthenticated.

   The protected route is `GET /api/v1/users/me/managed-clubs`, and **which
   route it is matters more than it looks.** It has to be one that no
   `permitAll` matcher covers — this one falls through to
   `.anyRequest().authenticated()` — because `SecurityFilterChainConfig`
   permits GET on `"/api/v1/clubs/**"` wholesale. Anything under `/clubs` is
   therefore unusable here: it is never challenged, so a "protected" assertion
   against it tests nothing.

   That is not hypothetical. This step named `GET /api/v1/clubs/my-club` until
   2026-09-08. When that mapping was deleted the path did not start failing at
   Security — it fell through to the public `/api/v1/clubs/{id}` handler, looked
   up a club named "my-club", and answered **404**
   ([BUG-038](../bugs/fixed_bugs.md#bug-038)). The step blocked the merge with
   a message about an unauthenticated request, which is the one thing that had
   not happened. **A renamed route and a route that quietly stopped being
   protected both surface only as *not 401/403*,** so 404 is now its own branch
   with its own message. The status is 403 rather than 401 because
   `DefaultExceptionHandler` maps `InsufficientAuthenticationException` to 403;
   the step accepts either, and `ClubAdminListingIT.managedClubsRequiresAuthentication()`
   pins the same 403 in the integration suite.

   Note what this implies for the fast loop: `scripts/verify.mjs` does not run
   compose, so **nothing local catches a stale assertion here.** Replay the job
   by hand (`docker compose up -d --build` from `docker/`, then the curls) when
   changing an endpoint this step names.
6. **Build and boot the production frontend image.** Compose pins
   `target: dev`, so the `runner` stage — the image that would actually ship —
   is built nowhere else. Runs on port 3001 to avoid the dev container on 3000.
   Since [BUG-016](../bugs/fixed_bugs.md#bug-016) that stage is built from
   `.next/standalone` and started with `node server.js`; it no longer copies
   `node_modules`, and npm is deleted from it.
7. **Trivy**, two passes. Pass one reports every fixable HIGH and CRITICAL with
   `--exit-code 0`. Pass two is the gate, narrowed to fixable CRITICAL with
   `--exit-code 1`. On failure the step now reports the Trivy finding **class**
   and how to route it. It previously said `Bump the base image`, which was the
   one cause that applied to none of the three findings in the first real
   failure — see BUG-016. **Since 2026-11-07 all three `trivy image` calls —
   report, gate, and the class list on failure — pass `--ignorefile
   "$GITHUB_WORKSPACE/.trivyignore.yaml"`**, so the three never disagree about
   what is excepted (ADR-022, BUG-064). The class-list call needed it too:
   without it, a failure message would name findings the gate had already
   excepted. Trivy itself is installed by the shared
   `.github/actions/setup-trivy` action, below, not by a step of this file.

Container logs dump `if: failure()`; teardown is `if: always()`.

### `.github/workflows/trivy-weekly.yml`

Added 2026-11-07 ([spec](../specs/2026-11-07-weekly-trivy-scan.md)). The
PR gate scans only when a PR or branch push triggers it, so BUG-019, BUG-035,
BUG-050 and BUG-064 were all found on a PR, days after their advisories were
published. This workflow runs the same scan **every Monday at 08:00 UTC**, an
hour after CodeQL, with no PR. It also runs on `workflow_dispatch`, and on a PR
that touches it or the shared action.

**Four targets, one SARIF category each:**

| Category | What | Why |
|---|---|---|
| `trivy-backend` | `backend/Dockerfile` | The image the gate scans |
| `trivy-frontend` | `frontend/Dockerfile --target runner` | Likewise |
| `trivy-eb` | `deploy/eb/Dockerfile` with the packaged jar as `app.jar` | **What Elastic Beanstalk runs.** Its `25-jre-alpine` base is not the gate's `25-jdk-alpine`, and nothing else ever builds it |
| `trivy-fs` | `trivy fs .`, skipping `backend/target` | `pom.xml` and `package-lock.json`, which is what Vercel builds the live site from |

Separate categories matter. Code scanning closes an alert when a later upload
in **the same category** no longer reports it, so one shared category would
let a clean frontend scan close the backend's alerts.

**Same threshold as the gate:** fixable CRITICAL fails, fixable HIGH is
reported, and every call reads `.trivyignore.yaml`, so ADR-022's exception and
its 2026-12-31 expiry apply here too. The scan step runs every target before
failing on any, so all four SARIF files exist. The uploads run `if: always()`,
and a final step fails the run, which is what emails Arpan.

**It scans `develop`, from a file on `main`** (Arpan, 2026-11-07). A
`schedule` only fires from the default branch, so the checkout names `develop`
explicitly. The uploads pass `ref: refs/heads/develop` and that commit's sha,
or the alerts would be filed against `main`. A PR run passes neither and
scans the PR. Consequences, accepted:
- **A green run says nothing about `main` while a fix sits unmerged.** On the
  day it was written, `develop` had `next` 16.4.5 while the live site served
  16.3.8.
- **Its alerts are under the `develop` branch filter** in Security → Code
  scanning, not the default view.
- **Nothing runs on a schedule until the file reaches `main`.**

Images are built with `docker build`, not compose. Compose refuses to render
a config without `docker/.env`'s secrets, and this job starts nothing. The
only other workflow holding `security-events: write` is `codeql.yml`, for the
same reason.

### `.github/actions/setup-trivy/action.yml`

The one place the Trivy version is pinned (0.74.0), used by `_docker.yml` and
`trivy-weekly.yml`, so the gate and the weekly scan can never run different
scanners against the same image. A second copy of `TRIVY_VERSION` was the
alternative, rejected for the reason gitleaks keeps one copy: a pin in two
files drifts. A composite action runs from the checked-out tree, so a job
must check out before using it.

### `.github/workflows/codeql.yml`

Standalone. Not called by `ci.yml`, not in `ci-success`, so a CodeQL failure
never blocks a merge. Matrix over `javascript-typescript` and `java-kotlin` with
`fail-fast: false`, `build-mode: none`, `queries: security-and-quality`.
Triggers on push to **`main` only**, PR to `main`, and a weekly Monday 07:00 UTC
cron.

**The main run is not a duplicate of the PR run, and must not be removed** when
tidying triggers elsewhere. Code scanning decides which alerts are *new on this
PR* by diffing against the most recent analysis of the default branch. With no
main analysis there is nothing to diff against and PR triage degrades to
reporting every alert in a touched file as new. It was a bare `push:` until
2026-08-16, meaning both languages were analysed on every push to every branch on
top of the PR run — the single largest source of wasted minutes in the repo.

The scheduled run is the point: it re-scans unchanged code against newly
published queries, catching vulnerabilities disclosed after the code was last
touched. Findings land under Security → Code scanning.

This is the only workflow with an elevated permission — `security-events: write`,
required to upload SARIF.

### `.github/workflows/codeql-triage.yml`

Added 2026-08-16. Reads the alerts a pull request's CodeQL run produced and
writes a triage of the ones that PR introduced back as one PR comment, edited
in place on later runs. A PR with no new alerts and no earlier comment gets
only a line in the job summary.

**Why it is a separate workflow.** `codeql.yml` uploads SARIF and exits; the
alerts do not exist until the code-scanning service has ingested it. Anything
that reads them has to run afterwards, and `workflow_run` is the only trigger
that fires at that point. Nothing inside `codeql.yml` could do this job.

**It never writes code, and `security-events` is `read`, not `write`.** A CodeQL
finding splits three ways — a real defect, code that is correct as written, and a
false positive needing dismissal — and only the first is safe to automate.
Dismissal in particular is a judgement about *intent*, so it stays a human action
on the Security tab. The triage exists to make the queue readable, not to empty
it.

**Two traps recorded here because both are silent:**

- `workflow_run` only fires for workflow files present on the **default branch**.
  On a feature branch this file does nothing at all, and the Actions tab shows no
  reason why. `workflow_dispatch` is there to exercise it before it reaches
  `main`.
- The job is restricted to `workflow_run.event == 'pull_request'`. `codeql.yml`
  also analyses `main` to keep the baseline fresh, but those alerts were already
  triaged on the PR that introduced them, so triaging again after the merge
  spends an agent run producing a report with no PR to post to. The
  `concurrency` group is keyed on the PR number, so a newer analysis of the
  same PR cancels the older triage instead of racing it to the comment.

**The alerts live under `refs/pull/N/merge`, not under the branch.** A
`pull_request` analysis files its alerts under the PR's merge ref. Until
2026-11-17 the triage queried `refs/heads/<branch>`, which for `develop` held
a months-old analysis (`codeql.yml` only scans pushes to `main`), so on PR #74
it reported nine stale alerts and missed alert 73, the one new finding. The PR
number now comes from `workflow_run.pull_requests[0]` (empty only for a fork
PR, which is skipped), and checkout uses the same merge ref, because the
alert line numbers point into the merge commit, not the PR head.

**New versus pre-existing is decided by alert number against `main`.** An
alert open on the PR ref and not open on `refs/heads/main` is one this PR
introduced; only those get a verdict, and the rest are listed one line each.
This is what the `main` baseline run in `codeql.yml` exists for. Both queries
pass `tool_name=CodeQL`, so Trivy's alerts on the same refs stay out of it.
When a later push leaves no new alert, the earlier triage comment is edited to
say so rather than left standing with a stale verdict.

### `.github/workflows/pr-checks.yml` + `scripts/pr-checks.mjs`

Title, template and size on PRs into `develop` only, **warnings only** (Arpan,
2026-11-23). Each finding is a `::warning::` annotation plus a step-summary
line; the job succeeds regardless, and is not a required check. The title uses
`.githooks/commit-msg`'s pattern, because a squash merge makes the PR title the
commit subject and no hook ever sees that commit. The template check wants a
`Spec:` value, a non-empty *What and why*, and *How I tested* holding something
beyond the template's own unticked boxes — so the template and
`pr-checks.test.mjs` change together. Size is additions + deletions from the
paginated `pulls/N/files` endpoint, lockfiles excluded, warning over 4,000.

The logic is a script rather than inline shell so `node --test
scripts/pr-checks.test.mjs` proves it locally. Title and body reach it through
`env:`, never `${{ }}` in a `run:` block: both are written by whoever opens the PR.

### `.github/workflows/delete-staleness-branch.yml`

Added 2026-11-30. When a PR closes merged and its head is a `docs/staleness-*`
branch in this repository, one job deletes that branch with
`gh api -X DELETE repos/…/git/refs/heads/<branch>`. Any other PR skips the job,
so every other branch is kept. The scheduled docs refresh opens one dated
branch per run, and Arpan chose to delete only those rather than turn on
GitHub's repository-wide *Automatically delete head branches* setting
(`delete_branch_on_merge`, still `false`), which would also delete feature
branches he keeps.

- **`contents: write` and nothing else**, with no checkout and no third-party
  action, so there is no sha to pin. It is not a check and is never required,
  and it must not be named `CI`.
- **The branch name reaches the shell through `env:`**, because whoever pushes
  a branch chooses its name.
- **A ref that is already gone is a success.** GitHub answers `422 Reference
  does not exist` when the branch was deleted by hand first, and the job reports
  that instead of failing.
- **It cannot delete `main` or `develop`.** The `docs/staleness-` prefix
  excludes them, and both rulesets carry a `deletion` rule.
- **It acts only after it is on the PR's base.** A `pull_request` run uses the
  workflow file from the merge result, so a refresh PR into a branch that lacks
  this file leaves its branch in place.

### `.github/workflows/deploy-backend.yml` — continuous deployment of the backend

Added 2026-12-05 ([spec](../specs/2026-12-05-backend-cd-elastic-beanstalk.md),
[ADR-028](../decisions/ADR-028-backend-deploys-as-a-ci-built-source-bundle.md),
setup runbook [`connecting-github-oidc.md`](connecting-github-oidc.md)).
**Unproved on GitHub**: it needs the AWS role from the runbook first.

- **Trigger:** `push` to `main` whose paths match `backend/**` (but not
  `backend/**/*.md`), `deploy/eb/**`, `scripts/package-eb.mjs` or the workflow
  itself; plus `workflow_dispatch`, skipped off `main`. Those are everything the
  running backend is built from; `contracts/` is read only by tests and
  `docker/` only by local Compose, so neither deploys.
- **Why a workflow-level `paths:` is safe here** when `ci.yml` forbids it: that
  rule exists because a required check that never starts blocks a merge. This
  check is not required and runs after the merge, so a skipped run is simply no
  deploy. It must never be named `CI`.
- **Build:** `mvnw -B clean package`, unit tests but no ITs, never
  `-DskipTests` (BUG-002); the PR already ran the full suite on the same merge
  result. Then `package-eb.mjs --skip-build`, the same script a manual deploy
  uses, and the job refuses a `-dirty` label or a backslash in a zip entry.
- **AWS:** `configure-aws-credentials` with `vars.AWS_DEPLOY_ROLE_ARN`, OIDC
  only. The `Production` GitHub Environment (case-sensitive in the token's
  subject) admits only `main`, and the role trusts only that Environment.
- **Deploy:** refuses unless the environment is `Ready` and not `Grey` (a paused
  production), uploads to `elasticbeanstalk-ca-central-1-<account>/github-deploys/`,
  registers the bundle name as the version label, `update-environment`, waits,
  then checks the running label and `/actuator/health` through CloudFront.
- **`concurrency: deploy-backend-prod`, never cancelled**: an interrupted
  `update-environment` leaves EB mid-deploy with nobody watching.

### `.github/workflows/claude-code-review.yml`

Runs on PRs into `main` and `develop`, on `opened`, `ready_for_review` and
`reopened` only (not `synchronize`, which spent an agent run per push). Two
`claude-code-action` steps in one job:

1. **Bug review** — the packaged `code-review` plugin, inline comments. It
   knows nothing about specs.
2. **Spec and template check** — PRs into `develop` only, `!cancelled()` so a
   failed step 1 does not skip it. One top-level comment: changes outside the
   linked spec, a spec still marked draft, a suggested semantic title, and a
   drafted description whose *How I tested* is always a TODO for the author.
   A separate step rather than extra text on the plugin command, which is not
   documented to take a checklist (Arpan, 2026-11-23). `--permission-mode
   default` makes its `--allowedTools` a strict list: `gh pr view`, `gh pr
   diff`, `gh pr comment`, and file reads. The PR title and body are never
   interpolated into its prompt; it reads them and is told they are data.

The job holds `pull-requests: write` since 2026-11-23, for step 2's comment.
The local counterpart is the `/open-pr` skill, which drafts the same title and
body from the session that ran the tests.

### `contracts/api-dto-fields.json` — the API contract

One list of JSON field names per DTO, read by a test on **each** side:
`backend/.../contract/ApiContractTest.java` and
`frontend/app/__tests__/api-contract.test.ts`.

**The gap it closes.** `frontend/app/types/index.ts` is a hand-written mirror of
the backend records — no OpenAPI generation, no shared package, three types
carrying a *Mirrors the backend…* comment and nothing enforcing it. Renaming a
field in `EventDTO` broke the frontend with **nothing failing anywhere**: the
backend suite passed, the frontend suite passed, and the defect reached a
browser. Neither suite could catch it alone, because neither side knows the
other's types. Path filtering was never the cause and running more jobs was
never the cure.

**How it works.** Both tests compare against the same file, so agreeing with it
is what makes them agree with each other.

- Backend: Jackson **introspection**, not serialisation of an instance — it needs
  no populated object and reports a field even when its value would be null. A
  test that built instances would silently stop checking any field left unset.
- Frontend: two layers. `Record<keyof ApiEvent, true>` is a compile-time
  exhaustiveness check — remove a field from the interface and the object has an
  excess property, add one and it is missing a key, so `npm run type-check` fails
  by name before any test runs. The assertion against the contract file is the
  runtime layer, and the one that catches interface-versus-record drift.
- Each side also asserts it mirrors **every** type the contract names, so adding
  a DTO to the file without a mirror fails rather than passing silently.

**Changing the API** means editing this file in the same commit as the code. Both
tests fail until both sides match, and the failure names the field and the side
that has not caught up.

Verified by simulating a rename (`organizerName` → `organiserName`) in the
contract: the backend test failed and the frontend test failed, independently.

### `.github/dependabot.yml`

Six entries, all weekly on Monday: maven `/backend`, npm `/frontend`,
github-actions `/`, docker `/backend`, docker `/frontend`, docker `/deploy/eb`.
Minor and patch are grouped into one PR per ecosystem; **majors are deliberately
ungrouped**. The one exclusion is the Spring Boot parent, where minor and major
version updates are ignored so it stays on 4.1.x, the line
[ADR-030](../decisions/ADR-030-spring-boot-4-1-with-jackson-2-defaults.md) chose.

Docker needs one entry per Dockerfile directory — Dependabot does not search
recursively. `/deploy/eb` was missing until 2026-11-08, so the base of the image
production runs (`eclipse-temurin:25-jre-alpine`, `deploy/eb/Dockerfile:18`) had
no update PRs at all; `trivy-weekly.yml` could report it but nothing proposed
the fix. A new Dockerfile directory needs its own entry here. Note that the gitleaks and Trivy binaries are resolved at run time,
so they are not Dependabot's to manage.

### `.dockerignore` (repo root)

`docker/docker-compose.yml` sets `context: ..` for both services, so the root
file — not `frontend/.dockerignore`, which sits a level too deep — is the one
that applies. Excludes `.git`, `.github`, `.claude`, all Markdown, every `.env`
form except `.env.example`, `*.pem`, `node_modules`, `.next` and build output.

The Java section is subtle:

```
backend/target/*
!backend/target/campusvibe-*.jar
```

The children are excluded rather than the directory, because Docker will not
re-include a file from a directory it has already excluded.

Measured: frontend build context **688 KB**; backend **76.03 MB**, which is the
jar alone — so the negation works.

### `.gitleaksignore`

One fingerprint: `JWTUtilTest`'s signing key, a literal chosen only because HS256
requires at least 32 bytes, flagged on entropy alone. The file's header states
the rule — an entry is only ever for a value that is provably not a credential;
anything that authenticated against a real system must be **rotated**, not
ignored, because rewriting history does not help once the commit is pushed.

### `.trivyignore.yaml` (repo root)

The Trivy gate's exceptions, added 2026-11-07 by
[ADR-022](../decisions/ADR-022-spring-webmvc-cves-excepted-until-boot-4.md).
**Empty since 2026-12-27:** Spring Boot 4 fixed all three `spring-webmvc` CVEs
it held ([ADR-030](../decisions/ADR-030-spring-boot-4-1-with-jackson-2-defaults.md)).
The file stays because every `trivy` call names it, and because the shape below
is the one a future entry must take.

Each entry is scoped three ways, which is what answers ADR-003's objection
that a suppression *silences the next one too*:
- **`id`** — a new CVE is still gated.
- **`purls`, versioned** — `pkg:maven/org.springframework/spring-webmvc@6.2.19`,
  so a version change, or any other package, falls out of scope.
- **`expired_at`** — after which Trivy stops honouring the entry and the gate
  fails again with no one having to remember.

YAML rather than a plain `.trivyignore`, because only the YAML form carries
`purls`, `expired_at` and a `statement`. Trivy 0.74.0
was proved to match a versioned purl by PR #71.

### `backend/pom.xml` — the unit/integration split

`maven-failsafe-plugin` declared with **no `<executions>` block**. Surefire runs
`*Test`; failsafe runs `*IT`. `spring-boot-starter-parent` already binds
`integration-test` and `verify` in its pluginManagement, so merely declaring the
plugin activates it — adding an execution would run every IT twice.

Three classes were renamed to make the split possible: `SearchIntegrationTest` →
`SearchIT`, `AuthenticationFlowIntegrationTest` → `AuthenticationFlowIT`,
`ClubAdminRequestFlowIntegrationTest` → `ClubAdminRequestFlowIT`.
`AbstractIntegrationTest` keeps its name — surefire's default includes match it,
but both plugins skip abstract classes.

Measured 2026-08-07: `./mvnw test` → **16 tests in 15.5 s**, no Docker.
`./mvnw verify` → **42 tests** expected, each run exactly once — 40 measured on
2026-08-05 plus the two new actuator cases; not re-measured since.

`ActuatorHealthEndpointTest` is the one deliberate exception to *surefire loads
no Spring context*. It costs 8.3 s, and it is worth that because it guards the
readiness contract the database and docker jobs both poll
([BUG-015](../bugs/fixed_bugs.md#bug-015)) — a unit test that fails in
seconds beats a container job that times out after ten minutes saying only that
nothing became healthy. Its annotations match `AbstractIntegrationTest` exactly,
so the TestContext cache reuses one context and failsafe pays nothing extra.
Keep new `@SpringBootTest` classes out of surefire unless they earn their place
the same way.

*(Its original justification — that the fast tier was the only place that could
fail on the push rather than on the PR — expired with the fast tier on
2026-08-16. The test is still worth its 8.3 s for the reason above.)*

---

## Design decisions

### General

| Decision | Problem it solves | Rejected alternative | If reverted |
|---|---|---|---|
| One orchestrator + reusable `_*.yml` | Component scoping and a single required check are both needed | Four independent workflows with workflow-level `paths:` | Branch protection becomes impossible again |
| `ci-success` gate treating `skipped` as pass | GitHub cannot require a check that never started | Requiring each component job | A frontend-only PR waits forever on `Expected — Waiting for status` |
| Branch pushes in a separate workflow, not a `push:` trigger on `ci.yml` | A required check is matched by name; two runs emitting `CI` make it ambiguous which one gated the merge | Add `push` back and branch on `github.event_name` | The gate could go green on a run that skipped the integration, migration and Docker jobs |
| Skip branch checks when the branch has an open PR | `push` + `pull_request` double-fire on the same commit | Let both run | Half of all CI minutes spent re-testing commits already tested |
| Fail **open** when detection is unreliable | `github.event.before` is all zeros on a branch's first push | Treating no-diff as no-change | A branch's first push silently tests nothing |
| Any `.github/workflows/**` edit runs everything | The pipeline cannot be trusted to scope its own change | Filtering workflow edits like any other path | A broken workflow edit merges untested |
| `permissions: contents: read` at every workflow top level | Default token scope is far wider than any job needs | Repo default | Every job carries write scope it never uses |
| `timeout-minutes` on every job | The GitHub default is **six hours** | Leaving it unset | One hung job burns a day of runner minutes |
| CI only; CD scoped out (until 2026-12-05) | No AWS account, registry, or OIDC role existed | Writing a deploy job against placeholders | A deploy workflow that cannot deploy — the exact stub deleted as BUG-008. Superseded by `deploy-backend.yml` once the environment existed and a manual deploy had run |

### Task-specific

**Why gitleaks scans `git`, not `dir`.** `dir` walks the filesystem with no
gitignore awareness — locally it read 99 MB of `frontend/.next` and returned
seven findings, every one a Next.js manifest key. `git` walks commits: 68
commits, 1.56 MB, 428 ms at gitleaks 8.30.1. It is also strictly stronger,
because a secret committed and later deleted is still compromised and only a
history scan sees it. Scanning the tree would report the repo clean while the
credential sat one `git log -p` away.

**Why the gitleaks binary rather than `gitleaks/gitleaks-action@v2`.** That
action requires a paid `GITLEAKS_LICENSE` for organisation-owned repositories and
fails closed without one. The binary has no such constraint. Its version is
resolved at run time rather than pinned, so a stale tag cannot break the
pipeline.

**Why `_docker.yml` builds its own jar.** Consuming `_backend.yml`'s artifact
would mean `needs: backend`, which serialises two jobs that should run in
parallel *and* breaks outright on a frontend-only PR — the docker job would still
need a jar while the backend job was skipped. The trade is deliberate: extra
runner minutes to keep the jobs parallel, accepting that docker smoke-tests a
bit-different jar than the one the backend job tested. Build-once-and-promote is
the real fix and belongs with CD, where a registry exists.

**Why the Trivy gate is CRITICAL-only.** Base images such as `node:24-alpine` and
`eclipse-temurin:25-jdk-alpine` routinely carry a handful of HIGHs that no change
in this repo can resolve. A gate that red-lights every PR for those trains people
to ignore CI — the same reasoning that kept frontend lint non-blocking until its
errors were actually fixed. Fixable CRITICALs are a small, actionable set. The
plan called for HIGH+CRITICAL; this is a deliberate departure, with tightening
tracked in `todo.md`.

The original wording here added *usually resolved by bumping a base image tag*.
[BUG-016](../bugs/fixed_bugs.md#bug-016) disproved it on the very first real
failure: of three CRITICALs, one was a declared runtime dependency, one was a
devDependency that had no business being in the image, and one was npm's own
bundled `tar` inside `node:24-alpine` **that no published tag fixed** — the
newer `node:25-alpine` carried an older, worse copy. Bumping the tag would have
fixed none of them. The gate now reports the finding class instead of asserting a
cause.

**Most failures of this gate are published, not written.** Three times now a
green branch went red with nothing in the repo changing — a new advisory
against a version the Spring Boot BOM picked
([BUG-019](../bugs/fixed_bugs.md#bug-019),
[BUG-035](../bugs/fixed_bugs.md#bug-035),
[BUG-050](../bugs/fixed_bugs.md#bug-050)). The lever is a
newer 4.1.x parent or, until one exists, a property override in
`backend/pom.xml`: `<tomcat.version>`
([ADR-003](../decisions/ADR-003-tomcat-pinned-beyond-the-boot-bom.md)) or
`<netty.version>`
([ADR-008](../decisions/ADR-008-netty-pinned-beyond-the-boot-bom.md)). Neither is
set since the move to Boot 4.1.4 on 2026-12-27. **Dependabot
does not bump a property that overrides a BOM**, so this gate is the only thing
that notices either going stale. BUG-050 also carried `next` 16.3.0 on the
frontend image, which was an ordinary lockfile bump.

**On Spring Framework 6.2 there was no lever** (BUG-064, 2026-11-07; closed by
Boot 4, 2026-12-27). `spring-webmvc` 6.2.19 is the last free 6.2.x, so two CRITICALs had no version
to pin. ADR-022 rejected the Boot 4 migration as the immediate fix (days,
while the same red gate held a Next.js RCE fix off the live site), paid 6.2
support, and leaving the gate red, and chose the scoped, expiring exception in
`.trivyignore.yaml` above. The frontend half of BUG-064 was again an ordinary
lockfile bump, `next` 16.3.8 → 16.4.5.

**A limit of image scanning worth stating plainly.** Now that the frontend image
ships `.next/standalone`, client-side dependencies have no `package.json` in it —
they are compiled into the browser chunks. Trivy cannot see them, so a green scan
says nothing about them. `swiper`'s prototype-pollution CVE was visible only
because the old image copied the whole `node_modules`; after the standalone
switch the same vulnerable code would ship silently. **Dependabot and
`npm audit` are the controls for client-side dependencies, not the image scan.**

**Why CodeQL is outside the gate.** CodeQL's extractors trail new language
releases and this project is on Java 25. Kept standalone with `fail-fast: false`,
a broken Java extractor still leaves the JavaScript results reporting and `main`
mergeable. `build-mode: none` analyses source directly instead of observing a
compile — fewer results, but it avoids needing CodeQL to drive Maven on JDK 25 at
all, which is exactly the fragility the design tolerates rather than depends on.
Security findings are advisory input to a human; the things that *must* stop a
merge — secrets, tests, migrations — live in `ci.yml`.

**Why actions are pinned to SHAs.** A tag is mutable: `actions/checkout@v4`
resolves to whatever that tag points at today, so a compromised or retagged
release executes in a job holding repository credentials with no diff to review.
SHAs are immutable, and Dependabot watches the `github-actions` ecosystem, so
they stay current without manual work. The same reasoning drove pinning gitleaks
and trivy, which are downloaded and executed as root — trivy previously ran an
install script piped from the upstream `main` branch.

*(This replaced a note on why the fast/full tier check was written in shell
rather than a GitHub expression — an empty string is falsy in GitHub
expressions, so `inputs.full-tier && '' || '-DskipITs'` evaluated wrong. Kept
here because the trap is real and worth knowing; the code it applied to is
gone.)*

**Why the database job boots the real jar instead of the Flyway CLI.** Booting
exercises the exact code path production uses, and `ddl-auto: validate` makes a
successful start double as an entity/schema drift check. The CLI would apply the
SQL and prove nothing about the entities.

**Why majors are ungrouped in Dependabot.** Majors are the ones that need
reading. Burying a major inside a *minor and patch* PR is how a breaking change
gets rubber-stamped.

**Why `--redact` on gitleaks.** The log is world-readable on a public repo.
Printing a match to prove it was found would publish it.

---

## Known gaps and blockers

**The full tier has run twice and failed twice — but it is advancing.** Run one,
on the merge to `main`, timed out in both full-tier jobs waiting on
`/actuator/health`, which did not exist
([BUG-015](../bugs/fixed_bugs.md#bug-015)). Run two got past the health probe,
through the compose stack, through the API smoke tests, built and booted the
production frontend image — and then failed on the Trivy gate with three fixable
CRITICALs ([BUG-016](../bugs/fixed_bugs.md#bug-016)). Each failure has been
one step further down the job than the last, which is what a pipeline being
brought up for the first time looks like.

Both are fixed and verified locally: the backend reproduced against
`pgvector/pgvector:pg15` — first boot UP in ~6 s with 8 of 8 migrations applied,
history clean, second boot UP with no re-apply, containerised backend UP in ~15 s
serving 8 clubs — and the frontend image rebuilt, booted (HTTP 200) and rescanned
to **zero fixable HIGH or CRITICAL findings**. **Neither fix is yet confirmed on
GitHub.** What has still never executed on a runner is now a much shorter list:
the Trivy gate *passing*, and the steps after it.

**Every readiness probe depends on one dependency.** Both full-tier jobs, the
compose backend healthcheck, and any future deployment health check all poll
`/actuator/health`. Removing `spring-boot-starter-actuator` from
`backend/pom.xml` breaks all of them at once, and none of it is a compile error.
This is now guarded by `ActuatorHealthEndpointTest` in the fast tier — verified
to fail with the exact CI symptom when the dependency is removed — so the
coupling is no longer silent. It is still a single point of failure worth
knowing about.

**Nine open dependency PRs are red** as of 2026-08-07. Three fail the *fast*
tier and are genuine breaking majors: `#22` eslint-config-next 16, `#21` eslint
10, `#20` lucide-react 1.28. Two fail both tiers: `#17` Spring Boot 4.1.0, `#15`
maven-minor-patch. Four fail only the full tier and are probably BUG-001. This is
the ungrouped-majors design working — but nothing tracked them for a day, which
is a process gap rather than a pipeline one.

**BUG-001 now blocks every merge.** This was a *predicted* blocker until
2026-08-07; branch protection made it a live one. Measured 2026-08-05 with
Docker running: `./mvnw verify` was **40 tests, 39 pass**. Adding
`ActuatorHealthEndpointTest`'s two cases should make that 42 and 41 — inferred,
not re-measured, because `verify` has not been run since. The single failure is
`SearchIT.semanticSearchMatchesMeaningWithoutSharedKeywords:163`. It runs in the
**full tier**, every pull request runs the full tier, and `CI` is required — so
**nothing can merge into `main` right now**, including the nine open Dependabot
PRs. Two ways out: fix [BUG-001](../bugs/bugs.md#bug-001), or quarantine
**that one method** with `@Disabled("BUG-001: …")`. Disabling the whole class
would also lose six passing search tests. Nothing else in the full tier is
known-red, so this single method is the whole gate.

**Branch protection settings live outside the repository.** Enabled 2026-08-07
on `main`: require a pull request, require branches to be up to date, require
the single check named **`CI`**. Two consequences that are easy to miss because
no file in this repo records them:

- **The required check is matched by display name.** `ci-success` renders as
  `CI` via its `name:`. Renaming that job silently leaves branch protection
  waiting on a check that no longer exists, and every PR hangs on
  `Expected — Waiting for status`. **Do not require the component jobs** — that
  reintroduces the deadlock the whole architecture exists to avoid.
- **Require-branches-up-to-date serialises merges.** Each merge makes every
  other open PR out of date, forcing an update and a fresh full-tier run. With
  nine Dependabot PRs open that is nine sequential update-and-rerun cycles at
  roughly twelve minutes each. Fine for a single maintainer; the standard fix
  when it stops being fine is a merge queue, which `merge_group` is already
  wired for.

**The V6 seed is load-bearing for two assertions.** `V6__insert_mock_clubs.sql`
seeds the 8 clubs that both `_docker.yml`'s `/api/v1/clubs` non-empty assertion
and `SearchIT.clubSearchFindsSeededClubs()` depend on.
[`database-lifecycle/SKILL.md`](../../.claude/skills/database-lifecycle/SKILL.md) plans to
move that seed into a dev seeder — that migration breaks both assertions, so they
must move together.

**Docker Hub rate limits.** `pgvector/pgvector:pg18` is pulled by the database
service container, the compose stack and Testcontainers. Anonymous pulls from
GitHub-hosted runners share an IP pool. If pulls start failing, mirror to GHCR.

**Node 24 is pinned in two places** — `frontend/Dockerfile` and
`_frontend.yml` — with no `engines` field or `.nvmrc` to enforce agreement.

**There is a second build of the frontend that this pipeline does not run.**
Vercel builds every push through its GitHub integration. It is not in `ci.yml`,
so it is not in `ci-success`, so branch protection has no opinion about it — a
frontend change can be green in `CI` and still fail to deploy, which is exactly
what [BUG-017](../bugs/fixed_bugs.md#bug-017) was. It also builds from a
*different* configuration: `next.config.ts` branches on `process.env.VERCEL` and
skips `output: standalone` there, because Vercel does its own file tracing and
`next build` crashes on the standalone step otherwise. That branch is deliberate,
but it means **CI cannot prove the Vercel build works** — and did not. No
`vercel.json` exists, so the root directory, build command, Node version and
every `NEXT_PUBLIC_*` value live only in the Vercel dashboard
([BUG-018](../bugs/bugs.md#bug-018)).

**`next.config.ts` also carries the image and media configuration**, added
2026-09-09 with the club media read path:

- `images.remotePatterns` names Unsplash only. Uploaded club images are served
  from this origin through the rewrite below, so they are local as far as
  `next/image` is concerned. Anything not listed is a *thrown error during
  render*, not a broken image.
- **It is the object form, and deliberately not `new URL()`.** A URL literal
  carries no query string, which Next reads as `search: ''` — *the src must not
  have one either*. The seeded club photos are all `?w=400`, so every one was
  refused with **400** under a message naming the hostname
  (`hostname "images.unsplash.com" is not configured`), which is the one thing
  that was correct. Nothing rendered `club.images` until the club page did on
  2026-09-16, so the entry had never been exercised
  ([BUG-060](../bugs/fixed_bugs.md#bug-060)). This is the remote twin of the
  `localPatterns` rule two bullets down — same `search: ''` default, opposite
  side of the boundary.
- `async rewrites()` maps `/media/clubs/:clubId/logo`, `/media/clubs/:clubId/images/:index`
  and, since 2026-09-12, `/media/events/:eventId/images/:index` onto
  `API_INTERNAL_URL`. **Since 2026-09-15 each also has a versioned form with one
  more path segment**, listed first and dropped from the destination, because
  `adapters.ts` ends every media URL in a hash of its stored key
  ([ADR-016](../decisions/ADR-016-media-urls-versioned-by-key-hash.md)). A
  segment, not `?v=`: with `images.localPatterns` unset Next applies
  `[{ pathname: '**', search: '' }]`, and `next/image` throws during render on a
  local `src` carrying a query string
  ([BUG-056](../bugs/fixed_bugs.md#bug-056)). Three separate problems collapse into this one rule: the
  optimizer runs server-side where `localhost:8080` is the frontend container
  rather than the backend; emitting a different absolute URL per side would be a
  hydration mismatch on `src`; and Next 16 refuses outright to optimize an
  upstream image whose host resolves to a private IP, which local development
  always is. **Unlike `NEXT_PUBLIC_*`, `rewrites()` is evaluated at request
  time**, so this one is not subject to BUG-004.
- The CSP `img-src` therefore stays `'self'` — the media never comes from the
  API host directly.
- `images.qualities` is `[75, 90]` (`next.config.ts:79`). Next 16 allows only
  `75` by default and coerces any other `quality` to it; `90` exists for the
  imported Instagram posters, whose small text blurs at 75
  (`EventPoster.tsx:54`, [`instagram-import.md`](instagram-import.md)).

**BUG-004 is unaddressed, and now runs on every full tier.** `NEXT_PUBLIC_*`
values are inlined at build time and the `builder` stage passes no build args, so
the production image ships them empty. BUG-016 rebuilt the `runner` stage but did
not touch the `builder` stage, which is where the defect lives. `_docker.yml` now
builds *and boots* that image on every full-tier run, so CI is exercising an
artifact that is already wrong in a way no assertion checks — the smoke test only
asks for HTTP 200 on `/`, which an empty API URL still returns.

---

## Possible improvements

Ordered by value, each with the reason it has not been done. Tracked in
[`todo.md`](../TODO/todo.md) under Infrastructure & CI/CD.

1. **Resolve BUG-001.** No longer merely a bug — it is the reason `main` cannot
   be merged into at all. Everything below is blocked behind it, because every
   change now arrives through a PR that must pass the full tier.
2. **Get one full-tier run green.** Everything past the health probe in
   `_database.yml` and `_docker.yml` — the compose secret fail-fast, the
   production frontend image, the Trivy gate — has still never executed on a
   runner, because the only full-tier run so far died before reaching it. The
   BUG-015 fix is verified locally and nowhere else.
3. **Fix BUG-004** — build args for `NEXT_PUBLIC_*`. Promoted because CI now
   builds and boots the production image on every full-tier run, so the pipeline
   is actively producing a misconfigured artifact. Cheap: two `ARG`/`ENV` lines
   before `npm run build` and matching `build.args` in compose.
4. **Tighten the Trivy gate to HIGH** — the frontend image now measures **zero**
   fixable HIGHs locally, so the noise floor is no longer a guess for that half.
   The backend image has not been measured. Do it after one clean full-tier run
   establishes both baselines together.
5. **Add `.nvmrc` or an `engines` field** so the Node version has one source of
   truth instead of two.
6. **Extend `_database.yml` when the dev seeder lands** — assert `DevDataSeeder`
   does not run under the `prod` profile, and that
   `count(embedding) = count(*)`.
7. **Build-once / promote-one-artifact** — removes the duplicate Maven build in
   `_docker.yml`. Needs a registry, so it belongs with CD.
8. **CD for the frontend.** The backend half shipped 2026-12-05
   (`deploy-backend.yml`, ADR-028, no registry needed). What follows is the
   original list, kept for the frontend half: an AWS account and EB
   environment (`docker/Dockerrun.aws.json` still carries the literal
   `<your-backend-image>:latest` placeholder), a GitHub OIDC role and trust
   policy, a registry decision between GHCR and ECR, and a Vercel project if the
   frontend goes there. **AWS auth must use OIDC** via
   `aws-actions/configure-aws-credentials` with `role-to-assume` — no long-lived
   `AWS_ACCESS_KEY_ID` repo secrets, and no LLM key in CI, ever.
9. **Merge queue.** `merge_group` is already in the trigger list, so enabling it
   is a settings change with no code behind it. Not needed for one maintainer
   today — but require-branches-up-to-date means each merge invalidates every
   other open PR, so the moment several PRs are in flight at once (the nine
   Dependabot ones, once BUG-001 unblocks them) this stops being optional.

---

## Change log

- **2026-12-05** — Backend continuous deployment. New `deploy-backend.yml`
  builds the jar on a push to `main` touching the backend, packages it with
  `package-eb.mjs --skip-build` and deploys it to Elastic Beanstalk through a
  GitHub OIDC role (ADR-028, Accepted 2026-12-06). Proved 2026-12-27, run 52140444439. Implementing agent.
- **2026-11-30** — Merged `docs/staleness-*` branches delete themselves. New
  `delete-staleness-branch.yml`, on `pull_request` `closed`, deletes the head
  branch only when the PR merged and the branch starts with `docs/staleness-`.
  The repository-wide auto-delete setting stays off. Unproved on GitHub until
  the next refresh PR merges into a base that holds the file. Implementing agent.

- **2026-11-29** — Terraform `fmt` and `validate` in CI
  ([spec](../specs/2026-11-29-terraform-ci-fmt-validate.md)). New reusable
  `_terraform.yml`, called by `ci.yml` behind a new `infra` filter and inside
  `ci-success`, and by `branch-checks.yml`; `verify.mjs` gained the Terraform
  component. No AWS access and no secret; `plan` is queued in `todo.md`.
  Proved locally (a misformatted `s3.tf` fails the check); unproved on GitHub
  until the branch's PR runs. Implementing agent.

- **2026-11-23** — A teammate's PRs target `develop`
  ([spec](../specs/2026-11-23-teammate-pr-workflow.md)). `ci.yml` and
  `claude-code-review.yml` gained `develop` as a PR base; the review gained a
  spec-and-template step; `pr-checks.yml` (warning-only title, template, size)
  and `scripts/pr-checks.mjs` are new; `.github/CODEOWNERS` and the PR template
  are new. Arpan created `Protect develop branch`; read back the same day, its
  target list was empty, and Arpan added `refs/heads/develop` that evening. CodeQL still runs on PRs into `main` only. Implementing
  agent.
- **2026-09-15** — `next.config.ts` gained a versioned form of each `/media`
  rewrite, `/:version` on the end and ignored by the destination, for media URLs
  that change when their image does
  ([BUG-056](../bugs/fixed_bugs.md#bug-056)). No `images.localPatterns`
  entry: a query-string version was tried first and crashed render. No workflow,
  hook or Dockerfile changed. Implementing agent.
- **2026-09-11** — The Trivy gate blocked PR #45 on two newly published
  CRITICALs, `netty-handler` 4.1.135 and `next` 16.3.0
  ([BUG-050](../bugs/fixed_bugs.md#bug-050)). `backend/pom.xml` gained
  `<netty.version>` ([ADR-008](../decisions/ADR-008-netty-pinned-beyond-the-boot-bom.md));
  added the paragraph on BOM pins under the Trivy gate. No workflow, hook or
  Dockerfile changed. Implementing agent.
- **2026-09-09** — `next.config.ts` gained `images.remotePatterns`, an
  `async rewrites()` proxying `/media/**` to `API_INTERNAL_URL`, and a note on
  why `img-src` did not have to be loosened. Written for the club media read
  path ([BUG-040](../bugs/fixed_bugs.md#bug-040)); described above beside the
  Vercel branch, since both are places this config differs by environment. No
  workflow, hook or Dockerfile changed. Implementing agent.
- **2026-08-16 (c)** — **Branch pushes test again, without the double run
  returning.** Dropping `push` from `ci.yml` had overshot: a branch with no PR
  ran nothing, which a push to `ci/github-actions` demonstrated. Added
  `branch-checks.yml` — its own workflow deliberately, because a required check
  is matched by name and a second run emitting `CI` could satisfy the gate
  having skipped the expensive jobs. It skips itself when the branch already has
  an open PR, so no commit is tested twice. `run-integration-tests` and
  `run-migrate` bring back the old tiering under names that describe behaviour
  rather than policy, defaulting to true. Secret scanning moved to
  `_secret-scan.yml` so its pinned scanner version has one home instead of two.
  *(main session)*

- **2026-08-16 (b)** — **Coarsened path filtering, and added a real API
  contract.** Per-component globs are a hand-written dependency graph whose
  failure mode is a silent skip reporting green, so they were replaced by one
  inverted filter: everything runs unless the change is provably inert. Free
  because the repo is public and CI now runs once per PR. Separately — and this
  is the gap that actually mattered — `contracts/api-dto-fields.json` plus a test
  on each side now pins the six DTOs the frontend hand-mirrors. Nothing had ever
  checked them, and running more CI jobs would not have: the frontend has no
  compile-time knowledge of the backend's types. *(main session)*
- **2026-08-16 (a)** — **Halved the CI bill without losing a check.** `ci.yml` and
  `codeql.yml` both listened to `push` and `pull_request` with no branch filter,
  so GitHub fired both for the same commit: 12 of the last 20 CI commits ran
  twice, one three times, and CodeQL analysed every branch on every push.
  `ci.yml` is now `pull_request` to main only — safe because the `Protect main`
  ruleset sets `strict_required_status_checks_policy: true`, which is now
  written down here as the load-bearing reason. Tiering went with the `push`
  trigger, since every surviving event was full-tier. `codeql.yml` keeps a
  main run, and the section says why so nobody prunes the code-scanning
  baseline. Also pinned every action to a SHA and gitleaks/trivy to versions,
  reversing the earlier deliberate choice to resolve gitleaks at run time.
  *(main session)*

- **2026-08-16** — Added `codeql-triage.yml`, so CodeQL findings get read
  without anyone remembering to look. Triage only: it comments, never commits,
  and holds `security-events: read` rather than `write` so it cannot dismiss an
  alert. Also recorded that `codeql.yml` now triggers on push to **every**
  branch, which is what gives the triage something to hang off. *(main session)*
- **2026-08-06** — Created. Documents the pipeline as of `88a03b1` plus the
  uncommitted step 5–6 work (blocking lint, Dependabot, CodeQL, Node 24).
  *(main session)*
- **2026-08-06** — Moved from `.claude/docs/` to `.claude/docs/architecture/`;
  added the *In one paragraph* and *Read this before you change anything here*
  sections required by the revised `implementation-docs` skill. No change to any
  described behaviour. *(main session)*
- **2026-08-07** — **The pipeline ran.** Status, opening banner, summary, known
  gaps and improvements all corrected: the fast tier is verified green on
  `00a0933`; the full tier remains unrun on this branch; nine dependency PRs are
  red. The prior claim that nothing had ever executed was stale for about a day
  and was being read as fact by every agent — found by `sparring` on its first
  invocation. *(main session)*
- **2026-08-07** — **The full tier ran for the first time, on the merge to
  `main`, and failed.** Both full-tier jobs timed out on `/actuator/health`;
  `spring-boot-starter-actuator` had never been a dependency
  ([BUG-015](../bugs/fixed_bugs.md#bug-015)). Status block, opening banner,
  summary, the `_database.yml` and `_docker.yml` sections and known gaps all
  updated. Both wait loops now report the last HTTP status on timeout, and the
  docker loop fails fast when the container stops. *(main session)*
- **2026-08-07** — Followed up on BUG-015 rather than only patching it.
  `ActuatorHealthEndpointTest` guards the readiness contract from the **fast**
  tier (verified to fail with the same `500` when the dependency is removed) and
  also asserts the actuator exposure ceiling holds. The compose backend gained a
  `healthcheck` and the frontend now waits on `service_healthy`. Fast tier is
  16 tests / 15.5 s, full tier 42. *(main session)*
- **2026-08-07** — **Branch protection enabled on `main`**: require a pull
  request, require branches up to date, require the single check `CI`. The
  document now describes an enforced gate rather than an intended one. Status
  block, banner, summary, overview and the `ci-success` entry updated; the
  *branch protection is not enabled* gap replaced with the settings that are now
  live and the two consequences they carry (the check is matched by display
  name; up-to-date serialises merges). **BUG-001 reclassified from a predicted
  blocker to an active one** — it fails the full tier, every PR runs the full
  tier, so nothing merges until it is fixed or quarantined. Improvements
  reordered behind it. *(main session)*
- **2026-08-07** — **Second full-tier run: past the health probe, failed on the
  Trivy gate** with three fixable CRITICALs
  ([BUG-016](../bugs/fixed_bugs.md#bug-016)). Fixed by bumping `swiper` and
  `tar`, switching the frontend to `output: standalone` so the production image
  stops carrying the devDependency tree, and deleting npm from the `runner`
  stage — the third finding was npm's own bundled `tar`, which no published Node
  tag fixes. The gate's failure message no longer claims the base image is at
  fault; it reports the finding class and how to route it. Two documented
  claims were **wrong and are corrected**: that fixable CRITICALs are *usually*
  a base-image bump, and — newly added — that a green image scan says anything
  about client-side dependencies, which it no longer can. The `output:
  standalone` improvement item is now done and has been replaced by BUG-004,
  promoted because CI builds and boots that image on every full-tier run.
  Also picked up outside the gate: 12 HIGH findings against `next` 16.2.0,
  including an authentication bypass, cleared by an in-range update to 16.3.0.
  *(main session)*
- **2026-08-07** — **`output: standalone` broke every Vercel build**
  ([BUG-017](../bugs/fixed_bugs.md#bug-017)), a regression from the commit
  above. `next build` reads `.next/next-server.js.nft.json` only inside the
  standalone path, and Vercel does its own tracing, so the step died on ENOENT.
  Made `output` conditional on `process.env.VERCEL`. **This document's claim
  that nothing is deployed was wrong** and is corrected throughout: Vercel has
  been building this repository through its GitHub integration the whole time,
  outside `ci.yml` and outside `ci-success`, so a green `CI` never implied a
  working deploy. Added as a known gap and as
  [BUG-018](../bugs/bugs.md#bug-018). *(main session)*
- **2026-08-18** — Reconciled the two sections the pre-push docs check kept
  flagging. `_database.yml`'s stated reason for existing was **wrong**: it said
  no test ever executes a migration, which stopped being true on 2026-08-17 when
  the `*IT` suites moved to Testcontainers with Flyway on and
  `ddl-auto: validate`. Replaced with the reason that survives — the double boot
  of the packaged jar, which the test containers cannot do because they start
  empty every time. Also recorded that the lint rules moved out of inline shell
  into `scripts/lint-migrations.mjs`, shared with `verify.mjs` so local and CI
  cannot diverge, and that it gates the backend build. *(implementing agent)*
- **2026-08-14** — **Moved the first line of defence off the runner and onto the
  machine that writes the code.** Two consecutive pushes broke the Frontend job:
  [BUG-026](../bugs/fixed_bugs.md#bug-026), a type error from checks that
  were never run, and then [BUG-027](../bugs/fixed_bugs.md#bug-027), a build
  that prerendered `/clubs` and needed a backend. The second passed locally
  **because the dev machine had the backend running**, which is the lesson:
  running CI's commands is not the same as running them in CI's environment.
  Added `scripts/verify.mjs` (CI's four frontend steps plus the backend tier, in
  CI's order, continuing past failures as CI does, with the build pointed at a
  closed port) and `.githooks/pre-push` to enforce it, scoped and failing open
  exactly as `ci.yml` does. Proved it works by reverting the `/clubs` fix and
  confirming the script reproduces the CI failure — same digest — with the
  backend container still up. Also fixed
  [BUG-025](../bugs/fixed_bugs.md#bug-025), without which the local suite
  reported a permanent false failure and the guardrail would have been ignored.
  *(main session)*
