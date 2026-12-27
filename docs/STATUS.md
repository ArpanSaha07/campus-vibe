# CampusVibe — status

**Code as of:** `ae85ac6` · 2026-12-27 · branch, PR and CI state read from GitHub. Items marked † are carried over from 2026-12-05 and were not re-checked.

Where the project actually is. Orient from this, **not from [`todo.md`](TODO/todo.md)**, which is the full queue. `/wrap-up` refreshes this file. **Keep it under 8 KB:** a session-start hook prints it, and at 52 KB sessions received only a 2 KB preview. A trap goes in `.claude/rules/`, a write-up in [`tasks-completed.md`](TODO/tasks-completed.md); here they get one line.

## Where things are

- **`develop` is at `ae85ac6`**, one docs commit ahead of `main` (`04788e7`). V38 to V44 are on both, so they are frozen.
- **Open PRs into `main`:** #97 (`develop`, `CI` red), #95 (backend deploy, green on 2026-12-07), #96 (docs refresh), and Dependabot's.
- **Production** has run since 2026-11-16 behind CloudFront, with the planner agent live since 2026-11-23 (†). Backend deploys are still by hand until #95 lands.

## Now (in order)

1. **P0: the Trivy gate is red on #97**, on two fixable CRITICALs in `app.jar`: CVE-2026-118028 in Tomcat 10.1.59 (fixed in 10.1.62, the `<tomcat.version>` lever) and CVE-2026-59313 in `spring-webmvc`, which likely has no free fix on Boot 3.5 ([ADR-022](decisions/ADR-022-spring-webmvc-cves-excepted-until-boot-4.md)). Any backend PR will hit the same gate.
2. **P1, due 2026-12-31: Spring Boot 4.** ADR-022's exception for two other `spring-webmvc` CVEs expires that day, and the gate goes red on those as well.
3. **Land and prove the backend deploy** (PR #95, `da3e436`, [ADR-028](decisions/ADR-028-backend-deploys-as-a-ci-built-source-bundle.md)). The workflow, spec and `connecting-github-oidc.md` runbook exist only on `infra/aws-pipeline`; expect docs conflicts with `develop`. After merging: check the deploy role's trust `sub` reads `environment:Production`, start *Deploy backend* by hand, add only the actions an `AccessDenied` names, then confirm port 80 on `sg-0e9453ad8fbde508e` admits only `pl-38a64351`. From then on a push to `main` touching the backend deploys production.
4. **P0: finish cleaning up the Instagram import** (†), already on `main`: four review findings that lose or wrongly merge events or accept any https link, events on placeholder clubs, no review screen for held candidates, broken UI. [Checklist](TODO/todo-instagram-ingestion-cleanup.md).
5. **Look at shipped work nobody has seen running** (†), with `node scripts/dev.mjs --jar`:
   - the homepage redesign: six cards at phone and desktop width, *Personalised for you* signed in with and without interests, and signed out
   - planner retrieval: *suggest tech events happening today* offers the GDG workshop and no bake sale
   - the Instagram admin section, and the planner agent's manual checks on the live site ([spec](specs/2026-11-16-planner-agent.md))
6. **Prove the teammate PR workflow** with a throwaway PR into `develop` (P1, †).
7. **Terraform follow-ups** (†): see a misformatted file turn `CI` red, delete the dead `[campusvibe-admin]` section from `~/.aws/credentials`, then the guard's PowerShell gap (P1), the IAM import, and `plan` in CI.
8. **What clubs need next** (P1, [review](reviews/2026-09-10-club-and-event-management.md)): who is coming to an event (CEM-12, names only) and event lifecycle status (CEM-11).
9. **Smaller** (†): point `AWS_S3_ENDPOINT` in your own `docker/.env` at `http://s3mock:9090` if it still names MinIO, the forged `X-Forwarded-For` test through CloudFront (P2), and the first-deploy follow-ups in `todo.md` under *Infrastructure & CI/CD*.

**Waiting on Arpan:** [ADR-016](decisions/ADR-016-media-urls-versioned-by-key-hash.md), [ADR-021](decisions/ADR-021-planner-streams-its-intro-out-of-strict-json.md) and [ADR-024](decisions/ADR-024-teammate-prs-into-develop-guided-not-gated.md) are Proposed; the [event location spec](specs/2026-09-17-event-location-autocomplete.md) is a draft, and its migration is now V45 or later.

## Open bugs that block

- [BUG-044](bugs/bugs.md#bug-044) High: accepting the CodeQL autofix loses every write to `Club.images` and `Event.images`.
- [BUG-003](bugs/bugs.md#bug-003) High: frontend route protection never executes; do not build on it.
- [BUG-001](bugs/bugs.md#bug-001), [BUG-002](bugs/bugs.md#bug-002) High: fixed in code, open pending a green GitHub run. Backend CI now passes on PRs, so check whether both can close.
- Lower: [BUG-004](bugs/bugs.md#bug-004), [BUG-007](bugs/bugs.md#bug-007), [BUG-018](bugs/bugs.md#bug-018), [BUG-042](bugs/bugs.md#bug-042), [BUG-053](bugs/bugs.md#bug-053). The rest are in [`bugs.md`](bugs/bugs.md).

## Watch out

Mostly what no rule file will tell you in time. Code traps are in [`.claude/rules/`](../.claude/rules/) and load with the code.

- **AWS changes are Arpan's**, and the guard hook does not watch PowerShell. Read [`rules/aws-handling.md`](../.claude/rules/aws-handling.md) before the first AWS call. Never release Elastic IP `3.97.216.208`, and change the media bucket in Terraform, never the console.
- **`docker compose up -d` does not rebuild images.** Use `node scripts/dev.mjs --rebuild` before believing a feature is missing.
- **Plain `verify.mjs` ignores uncommitted work**; use `--all --full`. On this machine it crashes before the frontend build ([BUG-069](bugs/bugs.md#bug-069)).
- **`NEXT_PUBLIC_*` and the CSP `connect-src` change on Vercel only at the next build.**
- **The Instagram import needs a platform admin before its first run**, and never retries a failed publish ([checklist](TODO/todo-instagram-ingestion-cleanup.md)).
- **Bug ids have collided three times.** Grep both bug files first; the highest issued is BUG-070.
- **ADR-004 has had two in-place amendments, the ceiling.** The next change supersedes it.
- **The body of `aws-deployment.md` is the old 2026-08-18 plan**; only its dated sections at the top are current.

## Recently shipped

Ten most recent; write-ups are in [`tasks-completed.md`](TODO/tasks-completed.md).

| Date | What landed |
|---|---|
| 2026-12-05 | Backend continuous deployment: PR #95, **not merged** |
| 2026-11-30 | Terraform `fmt` and `validate` in CI |
| 2026-11-29 | Terraform foundation, media bucket imported ([ADR-027](decisions/ADR-027-infrastructure-as-code-with-terraform.md)) |
| 2026-11-26 | Homepage redesign |
| 2026-11-26 | Planner honours the topic and day a prompt names ([BUG-070](bugs/fixed_bugs.md#bug-070)) |
| 2026-11-26 | Instagram import controls in both dashboards ([design](architecture/instagram-import.md)) |
| 2026-11-25 | Instagram auto-import, with known gaps |
| 2026-11-25 | S3Mock replaces MinIO ([ADR-026](decisions/ADR-026-s3mock-replaces-minio.md)) |
| 2026-11-25 | `node scripts/dev.mjs` starts the local stack ([doc](architecture/dev-script.md)) |
| 2026-11-23 | Teammate PR workflow, and the knowledge base moved to `docs/` |
