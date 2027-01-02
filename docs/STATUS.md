# CampusVibe — status

**Code as of:** `a0d0b67` plus the registration link (PR 140), 2027-01-01.

Production/PR
state below is carried from the previous status, not re-queried; † items remain unchecked.

Orient from this file, **not the full [`todo.md`](TODO/todo.md)**. `/wrap-up`
refreshes it; keep it under 8 KB for the session-start hook. Traps belong in
`.claude/rules/`; detailed write-ups in [`tasks-completed.md`](TODO/tasks-completed.md).

## Where things are

- **The backend is on Spring Boot 4.1.4** on `main` and in production (2026-12-27, [ADR-030](decisions/ADR-030-spring-boot-4-1-with-jackson-2-defaults.md)). No Trivy exception is left, so nothing expires on 2026-12-31. V38 to V63 are on `main` and frozen; the deploy of `a0d0b67` passed on 2027-01-01.
- **Sign-in has no passwords** since 2026-12-28: Google, or an emailed 6-digit code; platform admins use Google only ([`authentication.md`](architecture/authentication.md)). **Production sends real mail through SES**, but McGill files codes as Junk.
- **Production** was recorded at `63b9fa1` on 2026-12-28, behind CloudFront. Backend merges to `main` deploy automatically, with a measured 31-second API outage; shortening it is queued under *Cloud (AWS)*. Arpan retired the pre-deploy snapshot requirement on 2026-12-27; RDS backups are kept 7 days.

## Now (in order)

1. **P0: finish cleaning up the Instagram import** (†), already on `main`: one review finding (overlapping runs publish an event twice), the placeholder clubs made before 2026-12-31, broken UI. [Checklist](TODO/todo-instagram-ingestion-cleanup.md).
2. **Look at shipped work nobody has seen running** (†), with `node scripts/dev.mjs --jar`:
   - the homepage redesign: six cards at phone and desktop width, *Personalised for you* signed in and out
   - planner answers on `/planner`: asked of the real model by script only
   - the Instagram admin section, and the planner agent's manual checks on the live site ([spec](specs/2026-11-16-planner-agent.md))
3. **Sign-in follow-ups** (P1): code-delivery alerting and asking McGill IT to allow the domain (Arpan); queued under *Security*.
4. **Prove the teammate PR workflow** with a throwaway PR into `develop` (P1, †).
5. **Terraform follow-ups** (†): the formatting gate, dead `[campusvibe-admin]` credentials section, PowerShell guard gap (P1), IAM import and `plan` in CI.
6. **What clubs need next** ([review](reviews/2026-09-10-club-and-event-management.md)): duplicating (CEM-20) and archiving (CEM-11) an event.
7. **Smaller** (†): forged `X-Forwarded-For` through CloudFront (P2), first-deploy follow-ups, and whether the deploy role gets `ec2:DeleteLaunchTemplateVersions` (P3; [runbook](architecture/connecting-github-oidc.md) step 3).

**Waiting on Arpan:** [ADR-016](decisions/ADR-016-media-urls-versioned-by-key-hash.md), [ADR-021](decisions/ADR-021-planner-streams-its-intro-out-of-strict-json.md) and [ADR-024](decisions/ADR-024-teammate-prs-into-develop-guided-not-gated.md) are Proposed, and so are ADR-038, ADR-039, ADR-040, ADR-041 and ADR-042; place suggestions need `GOOGLE_PLACES_API_KEY` in Infisical for local use (live events already carry place ids, so production has it). [ADR-013](decisions/ADR-013-ses-mail-over-smtp-credentials.md) (SES over SMTP) too, though it runs.

## Open bugs that block

- [BUG-044](bugs/bugs.md#bug-044) High: accepting the CodeQL autofix loses every write to `Club.images` and `Event.images`.
- [BUG-001](bugs/bugs.md#bug-001), [BUG-002](bugs/bugs.md#bug-002) High: fixed in code, open pending a green GitHub run. Backend CI now passes on PRs, so check whether both can close.
- Lower: [BUG-004](bugs/bugs.md#bug-004), [BUG-007](bugs/bugs.md#bug-007), [BUG-018](bugs/bugs.md#bug-018), [BUG-053](bugs/bugs.md#bug-053), [BUG-071](bugs/bugs.md#bug-071). The rest are in [`bugs.md`](bugs/bugs.md).

## Watch out

Mostly what no rule file will tell you in time. Code traps are in [`.claude/rules/`](../.claude/rules/) and load with the code.

- **AWS changes are Arpan's**, and the guard hook does not watch PowerShell. Read [`rules/aws-handling.md`](../.claude/rules/aws-handling.md) before the first AWS call. Never release Elastic IP `3.97.216.208`, and change the media bucket in Terraform, never the console.
- **`docker compose up -d` does not rebuild images.** Use `node scripts/dev.mjs --rebuild` first.
- **Local startup uses Infisical dev /backend and /frontend.** Old `.env` and shell app overrides are ignored; worktrees share the DB password. The probe must use hostname `db` to avoid loopback trust ([BUG-076](bugs/fixed_bugs.md#bug-076), [`ci-and-build.md`](../.claude/rules/ci-and-build.md)).
- **Local PostgreSQL 18 data was preserved** in `docker_db_data_pg18` during the authorized password alignment. The old PG15 volume needs separate maintenance; never reset either to fix credentials ([notes](architecture/dev-script.md#moving-local-data-from-postgresql-15)).
- **Plain `verify.mjs` ignores uncommitted work**; use `--all --full`. On this machine it crashes before the frontend build ([BUG-069](bugs/bugs.md#bug-069)).
- **Production:** Infisical → SSM → EB ARN refs; Infisical → Vercel. Redeploy after sync; map new EB keys ([ADR-034](decisions/ADR-034-local-secrets-through-native-infisical-cli.md)). Wrong Turnstile secret: email sign-in 503.
- **Namecheap Mail Settings is on Custom MX**, so mailbox records are kept by hand ([list](architecture/connecting-ses.md)).
- **A backend from before V54 cannot be put back as it is:** its inserts leave out the event slug ([rollout](architecture/api-and-caching.md#event-url-slugs---adr-037)).
- **`NEXT_PUBLIC_*` and the CSP `connect-src` change on Vercel only at the next build.**
- **The Instagram import makes no clubs.** An account with no club page fills *Events to check* on the admin page; a lower account count there limits it ([ADR-042](decisions/ADR-042-the-import-drafts-what-it-is-not-sure-of.md)).
- **Bug ids have collided three times.** Grep both bug files first; the highest issued is BUG-085.
- **ADR-004 has had two in-place amendments, the ceiling.** The next change supersedes it.
- **The body of `aws-deployment.md` is the old 2026-08-18 plan**; only its dated sections at the top are current.

## Recently shipped

The most recent; write-ups are in [`tasks-completed.md`](TODO/tasks-completed.md).

| Date | What landed |
|---|---|
| 2027-01-02 | Platform admins choose the events the homepage shows first, five at most; a phone scrolls on through the rest; backend first ([spec](specs/2027-01-02-choose-homepage-events.md)) |
| 2027-01-02 | The drafts of every club you run, in one Drafts tab on Clubs you manage; backend first ([spec](specs/2027-01-02-drafts-of-all-your-clubs.md)) |
| 2027-01-02 | The event page and its preview show every photo, not only the banner (BUG-085) |
| 2027-01-01 | Registration dates on create, edit and the event page (V65), and Remind me with its emails (V66); backend first ([spec](specs/2027-01-01-registration-dates.md), [spec](specs/2027-01-01-registration-reminders.md)) |
| 2027-01-01 | My calendar in the account menu: a month grid of the events you are going to ([spec](specs/2027-01-01-my-calendar.md)) |
| 2027-01-01 | Custom dates and times in the Repeats menu, on create and edit (V64); backend first ([spec](specs/2027-01-01-custom-dates-for-events.md)) |
| 2027-01-01 | Links in event details, notes and club descriptions open in a new tab |
| 2027-01-01 | Free events can have a registration link that Save your spot opens (PR 140); backend first ([spec](specs/2026-12-31-club-event-management.md)) |
| 2027-01-01 | A club is promoted to the homepage from its editor, four at most (PR 138) ([spec](specs/2027-01-01-promote-a-club-from-its-editor.md)) |
| 2026-12-31 | Instagram events go only to existing clubs, or to drafts when unsure (V63, PR 137) ([spec](specs/2026-12-31-instagram-review-drafts.md)) |
| 2026-12-31 | The planner answers *all the events*, offers four or more clubs, and knows your profile and events (PR 136); all 108 asked of the real model ([spec](specs/2026-12-31-planner-answers.md)) |
| 2026-12-31 | Place suggestions on the event form and *View on Google Maps* (V62, PR 135); no suggestions without the Google key ([spec](specs/2026-09-17-event-location-autocomplete.md)) |
