# CampusVibe — status

**Code as of:** `63b9fa1` · branch, PR and CI state read from GitHub. Items marked † are carried over from 2026-12-05 and were not re-checked.

Where the project actually is. Orient from this, **not from [`todo.md`](TODO/todo.md)**, which is the full queue. `/wrap-up` refreshes this file. **Keep it under 8 KB:** a session-start hook prints it, and at 52 KB sessions received only a 2 KB preview. A trap goes in `.claude/rules/`, a write-up in [`tasks-completed.md`](TODO/tasks-completed.md); here they get one line.

## Where things are

- **The backend is on Spring Boot 4.1.4** on `main` and in production (2026-12-27, [ADR-030](decisions/ADR-030-spring-boot-4-1-with-jackson-2-defaults.md)). No Trivy exception is left, so nothing expires on 2026-12-31. V38 to V47 are frozen.
- **Sign-in has no passwords** since 2026-12-28: Google, or an emailed 6-digit code; platform admins use Google only ([`authentication.md`](architecture/authentication.md)). **Production sends real mail through SES**, but McGill files codes as Junk.
- **Production** runs `63b9fa1` since 2026-12-28, behind CloudFront. The first automated deploy, `f96e97c` on 2026-12-27, replaced a 2026-11-26 build (`0edfd4b`) that already had V44, whose version label misleadingly said 20261117. **A backend merge to `main` now deploys by itself**, and takes the API down for about 31 seconds; shortening that is queued in [`todo.md`](TODO/todo.md) under *Cloud (AWS)*. The pre-deploy snapshot is no longer needed (Arpan, 2026-12-27); automatic RDS backups, kept 7 days, are the way back.

## Now (in order)

1. **P0: finish cleaning up the Instagram import** (†), already on `main`: four review findings that lose or wrongly merge events or accept any https link, events on placeholder clubs, no review screen for held candidates, broken UI. [Checklist](TODO/todo-instagram-ingestion-cleanup.md).
2. **Look at shipped work nobody has seen running** (†), with `node scripts/dev.mjs --jar`:
   - the homepage redesign: six cards at phone and desktop width, *Personalised for you* signed in with and without interests, and signed out
   - planner retrieval: *suggest tech events happening today* offers the GDG workshop and no bake sale
   - the Instagram admin section, and the planner agent's manual checks on the live site ([spec](specs/2026-11-16-planner-agent.md))
3. **Sign-in follow-ups** (P1): an alert when codes stop sending, since nobody would know, and asking McGill IT to allow the domain (Arpan). Queued in [`todo.md`](TODO/todo.md) under *Security*.
4. **Prove the teammate PR workflow** with a throwaway PR into `develop` (P1, †).
5. **Terraform follow-ups** (†): see a misformatted file turn `CI` red, delete the dead `[campusvibe-admin]` section from `~/.aws/credentials`, then the guard's PowerShell gap (P1), the IAM import, and `plan` in CI.
6. **What clubs need next** (P1, [review](reviews/2026-09-10-club-and-event-management.md)): who is coming to an event (CEM-12, names only) and event lifecycle status (CEM-11).
7. **Smaller** (†): point `AWS_S3_ENDPOINT` in your own `docker/.env` at `http://s3mock:9090` if it still names MinIO, the forged `X-Forwarded-For` test through CloudFront (P2), and the first-deploy follow-ups in `todo.md` under *Infrastructure & CI/CD*. Also decide whether to grant the deploy role `ec2:DeleteLaunchTemplateVersions` (P3): each deploy logs it as denied, but it is only cleanup ([runbook](architecture/connecting-github-oidc.md) step 3).

**Waiting on Arpan:** [ADR-016](decisions/ADR-016-media-urls-versioned-by-key-hash.md), [ADR-021](decisions/ADR-021-planner-streams-its-intro-out-of-strict-json.md) and [ADR-024](decisions/ADR-024-teammate-prs-into-develop-guided-not-gated.md) are Proposed; the [event location spec](specs/2026-09-17-event-location-autocomplete.md) is a draft, and its migration is now V48 or later. [ADR-013](decisions/ADR-013-ses-mail-over-smtp-credentials.md) (SES over SMTP) is also still Proposed, though it is what runs.

## Open bugs that block

- [BUG-044](bugs/bugs.md#bug-044) High: accepting the CodeQL autofix loses every write to `Club.images` and `Event.images`.
- [BUG-001](bugs/bugs.md#bug-001), [BUG-002](bugs/bugs.md#bug-002) High: fixed in code, open pending a green GitHub run. Backend CI now passes on PRs, so check whether both can close.
- Lower: [BUG-004](bugs/bugs.md#bug-004), [BUG-007](bugs/bugs.md#bug-007), [BUG-018](bugs/bugs.md#bug-018), [BUG-042](bugs/bugs.md#bug-042), [BUG-053](bugs/bugs.md#bug-053), [BUG-071](bugs/bugs.md#bug-071). The rest are in [`bugs.md`](bugs/bugs.md).

## Watch out

Mostly what no rule file will tell you in time. Code traps are in [`.claude/rules/`](../.claude/rules/) and load with the code.

- **AWS changes are Arpan's**, and the guard hook does not watch PowerShell. Read [`rules/aws-handling.md`](../.claude/rules/aws-handling.md) before the first AWS call. Never release Elastic IP `3.97.216.208`, and change the media bucket in Terraform, never the console.
- **`docker compose up -d` does not rebuild images.** Use `node scripts/dev.mjs --rebuild` before believing a feature is missing.
- **Local PostgreSQL is 18 with a new, empty volume.** Copy a 15 database across before the backend first starts on it ([steps](architecture/dev-script.md#moving-local-data-from-postgresql-15)).
- **Plain `verify.mjs` ignores uncommitted work**; use `--all --full`. On this machine it crashes before the frontend build ([BUG-069](bugs/bugs.md#bug-069)).
- **Elastic Beanstalk reads secrets only at start**: restart the app server after changing one. A wrong Turnstile secret turns sign-in by email off with a 503.
- **Namecheap Mail Settings is on Custom MX**, so mailbox records are kept by hand ([list](architecture/connecting-ses.md)).
- **`NEXT_PUBLIC_*` and the CSP `connect-src` change on Vercel only at the next build.**
- **The Instagram import needs a platform admin before its first run**, and never retries a failed publish ([checklist](TODO/todo-instagram-ingestion-cleanup.md)).
- **Bug ids have collided three times.** Grep both bug files first; the highest issued is BUG-074.
- **ADR-004 has had two in-place amendments, the ceiling.** The next change supersedes it.
- **The body of `aws-deployment.md` is the old 2026-08-18 plan**; only its dated sections at the top are current.

## Recently shipped

Ten most recent; write-ups are in [`tasks-completed.md`](TODO/tasks-completed.md).

| Date | What landed |
|---|---|
| 2026-12-28 | SES connected, and clearer sign-in messages for admins and for Junk folders ([runbook](architecture/connecting-ses.md)) |
| 2026-12-28 | Passwordless sign-in and revocable cookie sessions, PR #111 ([spec](specs/2026-12-27-passwordless-sign-in.md)), deployed |
| 2026-12-28 | An outage or deploy no longer signs people out ([BUG-072](bugs/fixed_bugs.md#bug-072)), deployed |
| 2026-12-28 | jjwt 0.13.0; tokens from 0.11.5 still work, deployed |
| 2026-12-28 | PostgreSQL 18 in compose, tests and CI, matching RDS; Boot 4 follow-ups: ADR-029 and ADR-030 accepted, deprecated calls gone, Dependabot held on 4.1.x |
| 2026-12-27 | Spring Boot 4.1.4 and Jackson 3 ([spec](specs/2026-12-27-spring-boot-4.md)), deployed |
| 2026-12-27 | Backend continuous deployment merged (PR #95), first green deploy on attempt 5 of run 52140444439 |
| 2026-11-30 | Terraform `fmt` and `validate` in CI |
| 2026-11-29 | Terraform foundation, media bucket imported ([ADR-027](decisions/ADR-027-infrastructure-as-code-with-terraform.md)) |
| 2026-11-26 | Homepage redesign |
