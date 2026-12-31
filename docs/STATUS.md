# CampusVibe — status

**Code as of:** `815e5d8` plus club event management, 2026-12-31, on the feature branch.

Production/PR
state below is carried from the previous status, not re-queried; † items remain unchecked.

Orient from this file, **not the full [`todo.md`](TODO/todo.md)**. `/wrap-up`
refreshes it; keep it under 8 KB for the session-start hook. Traps belong in
`.claude/rules/`; detailed write-ups in [`tasks-completed.md`](TODO/tasks-completed.md).

## Where things are

- **The backend is on Spring Boot 4.1.4** on `main` and in production (2026-12-27, [ADR-030](decisions/ADR-030-spring-boot-4-1-with-jackson-2-defaults.md)). No Trivy exception is left, so nothing expires on 2026-12-31. V38 to V55 are shared and frozen; V56 to V59 are on the club event management branch.
- **Sign-in has no passwords** since 2026-12-28: Google, or an emailed 6-digit code; platform admins use Google only ([`authentication.md`](architecture/authentication.md)). **Production sends real mail through SES**, but McGill files codes as Junk.
- **Production** was recorded at `63b9fa1` on 2026-12-28, behind CloudFront. Backend merges to `main` deploy automatically, with a measured 31-second API outage; shortening it is queued under *Cloud (AWS)*. Arpan retired the pre-deploy snapshot requirement on 2026-12-27; RDS backups are kept 7 days.

## Now (in order)

1. **Release the event URL change after PR review:** apply backend V54 before the frontend, and allow public caches to refresh. The old backend needs slug insert compatibility before rollback ([rollout](architecture/api-and-caching.md#event-url-slugs---adr-037)).
2. **P0: finish cleaning up the Instagram import** (†), already on `main`: four review findings that lose or wrongly merge events or accept any https link, events on placeholder clubs, no review screen for held candidates, broken UI. [Checklist](TODO/todo-instagram-ingestion-cleanup.md).
3. **Look at shipped work nobody has seen running** (†), with `node scripts/dev.mjs --jar`:
   - the homepage redesign: six cards at phone and desktop width, *Personalised for you* signed in with and without interests, and signed out
   - planner retrieval: *suggest tech events happening today* offers the GDG workshop and no bake sale
   - the Instagram admin section, and the planner agent's manual checks on the live site ([spec](specs/2026-11-16-planner-agent.md))
4. **Sign-in follow-ups** (P1): code-delivery alerting and asking McGill IT to allow the domain (Arpan); queued under *Security*.
5. **Prove the teammate PR workflow** with a throwaway PR into `develop` (P1, †).
6. **Terraform follow-ups** (†): the formatting gate, dead `[campusvibe-admin]` credentials section, PowerShell guard gap (P1), IAM import and `plan` in CI.
7. **What clubs need next** (P1, [review](reviews/2026-09-10-club-and-event-management.md)): event lifecycle status (CEM-11) and repeating events (CEM-18), which are next.
8. **Smaller** (†): forged `X-Forwarded-For` through CloudFront (P2), first-deploy follow-ups, and whether the deploy role gets `ec2:DeleteLaunchTemplateVersions` (P3; [runbook](architecture/connecting-github-oidc.md) step 3).

**Waiting on Arpan:** [ADR-016](decisions/ADR-016-media-urls-versioned-by-key-hash.md), [ADR-021](decisions/ADR-021-planner-streams-its-intro-out-of-strict-json.md) and [ADR-024](decisions/ADR-024-teammate-prs-into-develop-guided-not-gated.md) are Proposed; the [event location spec](specs/2026-09-17-event-location-autocomplete.md) is a draft, and its migration must use a free version after V59. [ADR-013](decisions/ADR-013-ses-mail-over-smtp-credentials.md) (SES over SMTP) is also still Proposed, though it is what runs.

## Open bugs that block

- [BUG-044](bugs/bugs.md#bug-044) High: accepting the CodeQL autofix loses every write to `Club.images` and `Event.images`.
- [BUG-001](bugs/bugs.md#bug-001), [BUG-002](bugs/bugs.md#bug-002) High: fixed in code, open pending a green GitHub run. Backend CI now passes on PRs, so check whether both can close.
- Lower: [BUG-004](bugs/bugs.md#bug-004), [BUG-007](bugs/bugs.md#bug-007), [BUG-018](bugs/bugs.md#bug-018), [BUG-053](bugs/bugs.md#bug-053), [BUG-071](bugs/bugs.md#bug-071). The rest are in [`bugs.md`](bugs/bugs.md).

## Watch out

Mostly what no rule file will tell you in time. Code traps are in [`.claude/rules/`](../.claude/rules/) and load with the code.

- **AWS changes are Arpan's**, and the guard hook does not watch PowerShell. Read [`rules/aws-handling.md`](../.claude/rules/aws-handling.md) before the first AWS call. Never release Elastic IP `3.97.216.208`, and change the media bucket in Terraform, never the console.
- **`docker compose up -d` does not rebuild images.** Use `node scripts/dev.mjs --rebuild` before believing a feature is missing.
- **Local startup uses Infisical dev /backend and /frontend.** Old `.env` and shell app overrides are ignored; worktrees share the DB password. The probe must use hostname `db` to avoid loopback trust ([BUG-076](bugs/fixed_bugs.md#bug-076), [`ci-and-build.md`](../.claude/rules/ci-and-build.md)).
- **Local PostgreSQL 18 data was preserved** in `docker_db_data_pg18` during the authorized password alignment. The old PG15 volume needs separate maintenance; never reset either to fix credentials ([notes](architecture/dev-script.md#moving-local-data-from-postgresql-15)).
- **Plain `verify.mjs` ignores uncommitted work**; use `--all --full`. On this machine it crashes before the frontend build ([BUG-069](bugs/bugs.md#bug-069)).
- **Production:** Infisical → SSM → EB ARN refs; Infisical → Vercel. Redeploy after sync; map new EB keys ([ADR-034](decisions/ADR-034-local-secrets-through-native-infisical-cli.md)). Wrong Turnstile secret: email sign-in 503.
- **Namecheap Mail Settings is on Custom MX**, so mailbox records are kept by hand ([list](architecture/connecting-ses.md)).
- **`NEXT_PUBLIC_*` and the CSP `connect-src` change on Vercel only at the next build.**
- **The Instagram import needs a platform admin before its first run**, and never retries a failed publish ([checklist](TODO/todo-instagram-ingestion-cleanup.md)).
- **Bug ids have collided three times.** Grep both bug files first; the highest issued is BUG-079.
- **ADR-004 has had two in-place amendments, the ceiling.** The next change supersedes it.
- **The body of `aws-deployment.md` is the old 2026-08-18 plan**; only its dated sections at the top are current.

## Recently shipped

Ten most recent; write-ups are in [`tasks-completed.md`](TODO/tasks-completed.md).

| Date | What landed |
|---|---|
| 2026-12-31 | Club event management: who is coming, ticket links, team and event-change emails; pending merge, backend first ([spec](specs/2026-12-31-club-event-management.md)) |
| 2026-12-31 | Every remaining page rebuilt in design C, with place details for events (V55) and club edits in the activity log, PR #131, merged ([spec](specs/2026-12-31-remaining-design-c-pages.md)) |
| 2026-12-30 | Readable, stable event URLs; V54 backfill, numeric 308 redirects and slug links including email; full local verification green, pending merge/deployment ([spec](specs/2026-12-30-event-url-slugs.md)) |
| 2026-12-29 | Notification emails: reminders, new club events, weekly digest; **off until Arpan sets the properties** ([how](architecture/email-notifications.md#turning-it-on)) |
| 2026-12-29 | Infisical local runtime injection and safe DB credential checks; both health URLs and Watch reloads verified on the feature branch ([spec](specs/2026-12-29-infisical-local-development.md)) |
| 2026-12-28 | SES connected, and clearer sign-in messages for admins and for Junk folders ([runbook](architecture/connecting-ses.md)) |
| 2026-12-28 | Passwordless sign-in and revocable cookie sessions, PR #111 ([spec](specs/2026-12-27-passwordless-sign-in.md)), deployed |
| 2026-12-28 | An outage or deploy no longer signs people out ([BUG-072](bugs/fixed_bugs.md#bug-072)), deployed |
| 2026-12-28 | jjwt 0.13.0; tokens from 0.11.5 still work, deployed |
| 2026-12-28 | PostgreSQL 18 in compose, tests and CI, matching RDS; Boot 4 follow-ups: ADR-029 and ADR-030 accepted, deprecated calls gone, Dependabot held on 4.1.x |
