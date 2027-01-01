# Architecture Decision Records

An ADR records **one decision at the moment it was made**, and is then frozen. A
change of mind gets a *new* ADR that supersedes it — never an edit, because
editing destroys the record of what was believed at the time. The template, the
numbering rule and the evidence standard live in
[`adr.md`](../../.claude/skills/implementation-docs/adr.md).

**Status starts at `Proposed`, and only Arpan moves it to `Accepted`.** An
`Accepted` record he never approved is a process failure, not a shortcut.
Accepting one changes nothing about where it lives: the file stays here under
the same name, frozen, and the only edit it takes afterwards is its
`Implemented in:` link.

**An accepted ADR's `Revisit when` section is the part nobody reads at the right
moment**, because no ADR loads automatically — `rules/` load with the code they
govern, ADRs are read only when somebody comes looking. So every live trigger is
mirrored twice: as a line in the path-scoped rule that loads with the code which
would trip it, and, where it is foreseeable work, as an item in
[`todo.md`](../TODO/todo.md). The **Reopens when** column of the ADR table in
[`../README.md`](../README.md) lists them all with the rule file that carries
each. The reasoning stays here; only the trigger travels.

**Adding a record without adding its row here makes it invisible** — nobody
reads a folder, they read an index.

---

## The records

| # | Date | Status | Decides | Implemented in |
|---|---|---|---|---|
| [ADR-001](ADR-001-three-taxonomy-vocabularies.md) | 2026-08-20 | ✅ Accepted | Three naming vocabularies and only three: one shared `interest_catalogue` behind student interests, club tags **and** event topics · 13 `club_categories` · 22 events-only `event_formats` · **events get no category taxonomy at all** | [`user-profiles.md`](../architecture/user-profiles.md) — the interests half only; the club and event halves are unbuilt |
| [ADR-002](ADR-002-club-id-is-an-assigned-slug.md) | 2026-09-07 | 📝 Proposed — awaiting Arpan | `Club` keeps its assigned slug id and implements `Persistable`, so `save()` stops silently merging and handing back a different instance · rejected a surrogate id (nine foreign keys, a route and the DTO contract) and rule-only mitigation | — not yet built |
| [ADR-003](ADR-003-tomcat-pinned-beyond-the-boot-bom.md) | 2026-09-07 | 📝 Proposed — awaiting Arpan | `<tomcat.version>` is overridden past the Boot BOM until a parent manages 10.1.58 or newer · rejected a Boot 4 migration as a CVE remedy and a Trivy suppression outright | `backend/pom.xml` — shipped 2026-09-03 |
| [ADR-004](ADR-004-two-paths-create-a-club.md) | 2026-09-08 · **amended 2026-09-10 and 2026-12-30** | ✅ Accepted 2026-09-10 | Two paths create a club and neither leaves it ownerless: a platform admin creates directly and becomes owner, an ordinary user proposes and approval installs them · rejected open creation with creator-as-owner, admin-only creation, and an `ownerEmail` branch on create | `ClubService.createOwnedBy` (`create` deleted), `clubadmin/ClubCreationRequest*` — 2026-09-09 |
| [ADR-005](ADR-005-club-proposal-is-its-own-table.md) | 2026-09-08 | ✅ Accepted 2026-09-10 | A proposal lives in `club_creation_requests` and no `clubs` row exists until approval · rejected a status column on `clubs`, whose four filter sites publish an unapproved club if one is missed · slug reserved at submission and re-checked in the approval transaction | `V31__create_club_creation_requests.sql` — 2026-09-09 |
| [ADR-006](ADR-006-official-email-verified-only-by-round-trip.md) | 2026-09-08 | ✅ Accepted 2026-09-10 | `official_email_verified_at` is stamped only by redeeming a link mailed to that address, never by an administrative write · `setOfficialEmail` always nulls it · the round trip ships with SES, in a new `club_email_verifications` table rather than `auth_tokens` | `ClubAdminService.setOfficialEmail` — the admin-write half, 2026-09-09. The round trip is **not** built |
| [ADR-007](ADR-007-uploaded-media-is-streamed-by-the-api.md) | 2026-09-09 | 📝 Proposed — awaiting Arpan | Uploaded media is streamed by the API rather than handed out as a presigned or public S3 URL · images addressed by **index**, never by key · an uploaded SVG is never served as `image/svg+xml` · the frontend reaches it through a same-origin `/media/**` rewrite, not an absolute API URL · rejected presigned URLs (`FakeS3` cannot presign) and a public bucket + CDN (nothing provisioned) | `ClubController.logo`/`.image`, `adapters.ts`, `next.config.ts` — clubs only, 2026-09-09 ([BUG-040](../bugs/fixed_bugs.md#bug-040)) |
| [ADR-008](ADR-008-netty-pinned-beyond-the-boot-bom.md) | 2026-09-11 | 📝 Proposed — awaiting Arpan | `<netty.version>` is overridden past the Boot BOM, by the same lever ADR-003 uses for Tomcat · rejected excluding `netty-nio-client`, which nothing executes, because an `S3AsyncClient` would then fail at runtime · rejected a Trivy suppression | `backend/pom.xml` — 2026-09-11 ([BUG-050](../bugs/fixed_bugs.md#bug-050)) |
| [ADR-009](ADR-009-aws-guardrails-enforced-by-a-hook.md) | 2026-09-08 | 📝 Proposed — awaiting Arpan | AWS policy is enforced by a fail-closed `PreToolUse` hook covering both the CLI and the boto3 MCP path, allowlisted rather than blocklisted · rejected prose alone (a rule loads on a file read; AWS work starts with a command) and a `permissions.deny` list (no conditions, so the S3 carve-out is inexpressible) | `scripts/hooks/guard-aws.mjs` — shipped 2026-09-08 |
| [ADR-010](ADR-010-uploads-stream-through-the-api.md) | 2026-09-12 | ✅ Accepted 2026-09-12 | Uploaded media is **written** by the API as ADR-007 has it **read** by the API · presigned `PUT` rejected because the backend never sees the bytes, so BUG-039's content sniffing could not run before the object lands · `reference.md` §9 is a decided-against model, not a gap | nothing changes — ratifies `ClubController` / `EventController` as shipped |
| [ADR-011](ADR-011-minio-replaces-fakes3.md) | 2026-09-12 | ⛔ Superseded by ADR-026 (2026-11-24) | MinIO is the object store for local, CI and the media ITs · `FakeS3` **deleted**, and the commented `adobe/s3mock` block with it · `aws.s3.mock` deleted rather than set false, so the client is never chosen by a boolean · BUG-039's traversal guard moves to `MediaKeys.assertSafeKey` · `commons-io` falls out with the stub | `s3/S3Config.java`, `docker/docker-compose.yml`, `MinioTestContainer` — 2026-09-12 |
| [ADR-012](ADR-012-one-media-bucket-with-prefixes.md) | 2026-09-12 | ✅ Accepted 2026-09-12 | One media bucket, `campusvibe-prod-media`, separated by key prefix rather than one bucket per media kind · no key changes and nothing migrates, since `MediaKeys` already writes the §7 prefixes · no IAM change and no new spend, since the EC2 role's inline grant already names exactly this bucket · rejected two buckets and rejected two properties pointing at one | `s3/MediaBucket.java`, `application.yml` — 2026-09-12 ([BUG-051](../bugs/fixed_bugs.md#bug-051)) |
| [ADR-013](ADR-013-ses-mail-over-smtp-credentials.md) | 2026-09-12 | 📝 Proposed — awaiting Arpan | Production mail is sent through SES's SMTP interface with SMTP credentials · the key is fenced: created by Arpan in the console, `ses:SendRawEmail` on the domain identity only, stored in two EB properties · rejected the SES v2 API through the instance role for the first deployment, and deferring mail | — not yet built; [`connecting-ses.md`](../architecture/connecting-ses.md) §7–§8 |
| [ADR-014](ADR-014-one-embedding-call-per-search-via-the-cache.md) | 2026-09-14 | 📝 Proposed — awaiting Arpan | A search costs one OpenAI embedding call because `QueryEmbeddingCache` is a Caffeine `AsyncCache` whose concurrent callers join the in-flight query, on virtual threads · rejected a combined `GET /api/v1/search` returning both lists, which would also halve rate-limit use but adds a DTO to the contract | `search/QueryEmbeddingCache.java` — 2026-09-14 |
| [ADR-015](ADR-015-event-banner-is-the-first-photo.md) | 2026-09-15 | ✅ Accepted 2026-09-15 | An event holds up to ten photos ordered by `sort_order` (V34), and position 0 is its banner, chosen by the club and live on the event page · rejected a `banner_image_key` column, an unordered table, and building the platform-approval flow first — which stays, for the homepage carousel | `EventService.makeBanner`, `V34__add_event_images_sort_order.sql` — 2026-09-15 |
| [ADR-016](ADR-016-media-urls-versioned-by-key-hash.md) | 2026-09-15 | 📝 Proposed — awaiting Arpan | Media URLs end in a hash of the stored key as a path segment, so a URL changes exactly when its image does · rejected `?v=` (next/image throws on it), uncached image responses, and addressing by key | `adapters.ts` `mediaVersion`, `next.config.ts` rewrites — 2026-09-15 ([BUG-056](../bugs/fixed_bugs.md#bug-056)) |
| [ADR-017](ADR-017-api-https-through-cloudfront-not-a-load-balancer.md) | 2026-09-15 | ✅ Accepted 2026-09-22 | When the load balancer is retired, API HTTPS terminates at CloudFront (ACM cert in `us-east-1`, caching off, HTTP→HTTPS at the edge) in front of a single-instance environment whose port 80 admits only the CloudFront origin-facing prefix list · `ClientIpResolver` fixed first · rejected keeping the ALB (~$25–30/month balancing one instance), Let's Encrypt on the instance, and Cloudflare (moves DNS off Namecheap) | `ClientIpResolver` `6128aa0` (2026-09-22); the AWS cutover 2026-11-07, distribution `E2T616L10NJZG8` — [`pausing-production.md`](../architecture/pausing-production.md), [spec](../specs/2026-09-22-cloudfront-single-instance.md) |
| [ADR-018](ADR-018-google-renders-and-styles-its-own-button.md) | 2026-09-15 | ✅ Accepted 2026-09-15 | The Continue with Google control **is** Google’s own button, rendered and styled by GIS through `theme` / `size` / `shape` / `text` / `width` alone · the hidden-button click proxy is deleted, because GIS began serving a cross-origin iframe and nothing in a page can click into one · rejected an invisible overlay of Google’s button over ours (the same fragile coupling, silent when the hit area drifts) and the OAuth code flow (a new endpoint, and a client secret where there is only a public client id) | `GoogleAuthButton.tsx` — 2026-09-15 ([BUG-057](../bugs/fixed_bugs.md#bug-057)) |
| [ADR-019](ADR-019-planner-answer-is-intro-plus-typed-picks.md) | 2026-09-16 | ✅ Accepted 2026-09-16 | A planner answer is intro text plus typed picks `{kind, id, reason}` of one kind, the intro streamed and the picks arriving in the closing `done` frame · rejected prose with inline `[[event:id]]` markers (layout left to the model) and a fully structured, unstreamed reply | [`ai-planner.md`](../architecture/ai-planner.md) — frontend 2026-09-16 (`2b8cfe4`); backend 2026-09-16, uncommitted |
| [ADR-020](ADR-020-event-attendable-until-its-end-time.md) | 2026-09-16 | ✅ Accepted 2026-09-16 | Every event has a required end, after its start and at most 14 days later, and is still attendable while `end_time > now()` — one comparison for search, `?upcoming=true`, the dashboards, My events and the Happening now badge · rejected a default duration, start-only filtering and an optional end · event times shown and entered in America/Toronto | V35, `EventService`, `SearchRepository`, `lib/event-time.ts`, `lib/event-zone.ts` — 2026-09-16 (`95418a1`) |
| [ADR-021](ADR-021-planner-streams-its-intro-out-of-strict-json.md) | 2026-09-16 | 📝 Proposed — awaiting Arpan | The planner makes one streamed completion per message with a strict JSON schema, `intro` first, and decodes the intro out of the partial JSON for `delta` frames; the stored answer comes from a full parse · rejected two calls (double cost, an intro that can disagree with its picks) and plain text then a delimited JSON block (no enforcement) | `OpenAiLlmClient`, `IntroStreamReader`, `PlannerAnswers` — 2026-09-16, uncommitted |
| [ADR-022](ADR-022-spring-webmvc-cves-excepted-until-boot-4.md) | 2026-11-07 | ✅ Accepted 2026-11-07 | CVE-2026-47884 and CVE-2026-47890 in `spring-webmvc` 6.2.19 are excepted from the Trivy gate by a `.trivyignore.yaml` scoped by id, by `purl` and by an `expired_at` of 2026-12-31, then Spring Boot 4 removes them · no free 6.2.x fix exists and 3.5.16 is the last parent · neither `XsltView` nor SSE view fragments is used · departs from ADR-003's rejection of suppression · rejected Boot 4 first (blocks the live Next.js fix for days), paid 6.2 support, and leaving the gate red | `.trivyignore.yaml`, `_docker.yml` — 2026-11-07, uncommitted |
| [ADR-023](ADR-023-planner-acts-through-server-validated-tool-calls.md) | 2026-11-16 | ✅ Accepted 2026-11-16 | The planner acts on the account through a bounded tool-calling loop (4 rounds) ahead of its existing streamed strict-JSON answer · follow, RSVP, save and their undos run directly; Google Calendar stays the template link the student clicks · every argument validated by the server, ids fenced to this turn's candidates and the student's own relations · supersedes ADR-021's one call per message, extends ADR-019 with `actions` · rejected actions as a field of the strict answer and a provider-hosted agent runtime | [`ai-planner.md`](../architecture/ai-planner.md) — `PlannerToolExecutor`, V37 — 2026-11-16, uncommitted |
| [ADR-024](ADR-024-teammate-prs-into-develop-guided-not-gated.md) | 2026-11-23 | 📝 Proposed — awaiting Arpan | A teammate's PRs go into `develop`; hard gates only where GitHub enforces them (`CI`, one approval, code owners, Arpan bypasses) · spec approval a written rule, title, template and size warnings only, branch names a suggestion · rejected a CI spec gate, blocking checks, a branch regex, trunk-based PRs into `main`, and a staging backend | [`ci-cd-pipeline.md`](../architecture/ci-cd-pipeline.md) — `pr-checks.yml`, CODEOWNERS, `CONTRIBUTING.md`, `/open-pr` — 2026-11-23, uncommitted |
| [ADR-025](ADR-025-knowledge-base-lives-in-docs-claude-keeps-the-wiring.md) | 2026-11-23 | ✅ Accepted 2026-11-23 | The knowledge base lives in a flat root `docs/` so any agent or person finds it; `.claude/` keeps only what Claude Code executes (`CLAUDE.md`, path-scoped `rules/`, skills, commands, hooks) · `CONTRIBUTING.md` stays at the root · rejected staying in `.claude/`, moving `rules/` (ends auto-loading), a symlink, and `CONTRIBUTING.md` in `docs/` | `check-links.mjs`, `check-docs.mjs`, `session-context.mjs`, CODEOWNERS, `CLAUDE.md` — 2026-11-23, uncommitted |
| [ADR-026](ADR-026-s3mock-replaces-minio.md) | 2026-11-24 | ✅ Accepted 2026-11-24 | `adobe/s3mock`, pinned, replaces MinIO in the IT container and compose; `minio-init` deleted; the BUG-063 CI blocks restored · supersedes ADR-011 · rejected RustFS (1.0 since Sep 2026), the `pgsty/minio` fork (one maintainer, archived upstream), SeaweedFS (setup for three operations) and LocalStack (needs an auth token since 2026-03-23) | — not yet built; [spec](../specs/2026-11-24-s3mock-replaces-minio.md) |
| [ADR-027](ADR-027-infrastructure-as-code-with-terraform.md) | 2026-11-29 | ✅ Accepted 2026-11-29, amended 2026-11-29 | Terraform describes the AWS infrastructure, state in a private versioned S3 bucket with S3-native locking, existing resources adopted one group at a time by `import` blocks · resources Elastic Beanstalk creates are never imported · applies are Arpan's, enforced by `guard-aws.mjs` · rejected CloudFormation/CDK (EB already runs its own stack; two owners) and console plus runbooks (no drift detection) | `infra/terraform/`, `guard-aws.mjs` — `7ec2397`; CI checks `_terraform.yml`, uncommitted; [spec](../specs/2026-11-29-terraform-foundation.md) |
| [ADR-028](ADR-028-backend-deploys-as-a-ci-built-source-bundle.md) | 2026-12-05 | ✅ Accepted 2026-12-06 | On a push to `main` touching the backend, GitHub Actions builds the jar, packages it with `package-eb.mjs --skip-build`, uploads it to the EB service bucket and deploys it through a console-made OIDC role · no registry · rejected ECR (cost and IAM before the PR gate scans the production image), GHCR (a stored pull credential or a public image) and staying manual | `deploy-backend.yml`, `da3e436`; [spec](../specs/2026-12-05-backend-cd-elastic-beanstalk.md) |
| [ADR-029](ADR-029-functional-sse-cve-excepted-until-boot-4.md) | 2026-12-27 | ✅ Accepted 2026-12-27 | CVE-2026-59313 (`spring-webmvc`, functional-framework SSE) is fixed by moving to Spring Boot 4 first, with no exception kept · rejected a scoped exception expiring 2026-12-31 (first proposed, briefly in place) and a later expiry (two deadlines) | `backend/pom.xml`, `.trivyignore.yaml` — `b02ff84` |
| [ADR-030](ADR-030-spring-boot-4-1-with-jackson-2-defaults.md) | 2026-12-27 | ✅ Accepted 2026-12-27 | Spring Boot 4.1.4 and Jackson 3 with `use-jackson2-defaults` · removes the ADR-003 and ADR-008 overrides and every ADR-022 and ADR-029 exception · rejected 4.2 (a month old), 4.0 (support ends 2026-12-31), the deprecated Jackson 2 bridge, and Jackson 3's stricter defaults (would refuse requests that work today) | `backend/pom.xml`, `application.yml` — `b02ff84`; `.github/dependabot.yml` |
| [ADR-031](ADR-031-passwordless-sign-in-google-or-emailed-code.md) | 2026-12-27 | ✅ Accepted 2026-12-27 | Passwords are removed: sign-in is Google or a 6-digit emailed code, with no account until the code is accepted, Turnstile on every code request, and Google only for platform admins · rejected passwords with a confirmed address, emailed links, and an optional password | `backend/…/auth/code/`, `auth/turnstile/`, `SignInFlow.tsx`; [spec](../specs/2026-12-27-passwordless-sign-in.md) |
| [ADR-032](ADR-032-session-in-an-httponly-cookie.md) | 2026-12-27 | ✅ Accepted 2026-12-27 | The session is a revocable database row behind an httpOnly cookie, 90 days from last use, traded for a 15-minute JWT held in memory · sign-out remembers the browser unless the person chooses to forget it · rejected a longer JWT in `localStorage` and a cookie on every endpoint | `backend/…/auth/session/`, `frontend/app/lib/session.ts`; [spec](../specs/2026-12-27-passwordless-sign-in.md) |
| [ADR-033](ADR-033-one-design-system-on-every-page.md) | 2026-12-29 | 📝 Proposed 2026-12-29 — awaiting Arpan | One design system on every page, declared once in `globals.css` and `components/ui/`; pages with no design keep their layout · rejected keeping the old set beside it and one set with two themes | `frontend/app/globals.css`, `components/ui/`; [spec](../specs/2026-12-29-design-c-frontend.md) |
| [ADR-034](ADR-034-local-secrets-through-native-infisical-cli.md) | 2026-12-29 | Accepted 2026-12-29 - Arpan | Infisical is the source of truth: native CLI injects one dev /backend and /frontend snapshot into local Compose; existing prod /backend syncs to SSM Parameter Store → EB, prod /frontend syncs to Vercel Production · CI remains independent · rejected persistent local `.env`, Node-packaged CLI and SDK/HTTPS machine credentials | [`dev-script.md`](../architecture/dev-script.md), `scripts/lib/dev-secrets.mjs`; verified on the Infisical feature branch |
| [ADR-035](ADR-035-closing-an-account-deletes-the-person.md) | 2026-12-29 | 📝 Proposed 2026-12-29 — awaiting Arpan | Closing an account deletes everything about the person at once; the club activity log keeps its entries with the name replaced by *Deleted account* · refused for platform admins, club owners and club admins · rejected leaving the names in the log and deleting its entries | `AccountClosureService.java`, `V50`, `CloseAccount.tsx` |
| [ADR-036](ADR-036-a-platform-admin-deletes-a-club-for-good.md) | 2026-12-30 | 📝 Proposed 2026-12-30 — awaiting Arpan | A platform admin deletes a club for good, with its events and pictures; the activity log stays, and its Instagram account is no longer imported · rejected archiving and refusing a club that has events | `ClubDeletionService.java`, `V52`, `DeleteClub.tsx`; [spec](../specs/2026-12-30-delete-a-club.md) |

**ADR-027 carries one in-place amendment, dated 2026-11-29, against the same
rule and by Arpan's decision**: Terraform does not manage the Elastic Beanstalk
environment. EB's own CloudFormation stack and the secret properties make it a
second owner of the same resources. It is appended below the original record,
which is unchanged, and it names the two lines it supersedes.

**ADR-004 carries two in-place amendments, both dated 2026-09-10 and both
against the frozen-record rule above.** Arpan decided each knowingly:

1. **Scope.** The record said a club proposal is *text only*, and the reasoning
   behind it — no club id, no S3 key — only ever applied to images. The four
   contact links now ship on a proposal, so the sentence described a scope that
   no longer holds.
2. **Fact.** It named the eight ownerless clubs seeded by `V6` as the permanent
   exceptions to *every club has an owner*. `V32` retired those rows the day
   after the ADR shipped, and `DevDataSeeder` now leaves exactly two unowned on
   purpose, recreated on every cold start under the `dev` profile alone.

Neither touches the decision the record exists for, both are marked where they
sit rather than folded into the original prose, and a reversal of the
*decision* would still get its own numbered ADR. **Two amendments is the
ceiling** — a third would mean this record is being maintained rather than
frozen, and the honest answer at that point is a superseding ADR.

**ADR-001 holds seven decisions rather than one**, against `adr.md`'s
one-per-file rule, and argues the exception in its own header: they are a single
interlocking choice about how this platform names things, so each is unreadable
alone. A reversal of any one of them gets its own numbered ADR.

---

## Event URL decision

| # | Date | Status | Decides | Implemented in |
|---|---|---|---|---|
| [ADR-037](ADR-037-event-pages-use-stored-title-and-random-slugs.md) | 2026-12-30 | Accepted - Arpan | Stable public event URLs use a normalized title plus six random characters; numeric page links redirect and database ids remain | Full automated verification passed on `0e06fea` plus the feature; [spec](../specs/2026-12-30-event-url-slugs.md) |
| [ADR-038](ADR-038-event-drafts-live-in-their-own-table.md) | 2026-12-31 | 📝 Proposed 2026-12-31 — awaiting Arpan | Event drafts are rows in `event_drafts`, the form kept as JSON; publishing creates the event · rejected a status column on `events` | `V60`, `EventDraftService.java`; [spec](../specs/2026-12-31-drafts-and-repeating-events.md) |
| [ADR-039](ADR-039-a-repeating-event-is-one-event-per-date.md) | 2026-12-31 | 📝 Proposed 2026-12-31 — awaiting Arpan | A repeating event is one event per date, tied by `series_id`, for up to a year · rejected one event with a rule | `V61`, `Repeat.java`; [spec](../specs/2026-12-31-drafts-and-repeating-events.md) |
| [ADR-040](ADR-040-place-suggestions-through-our-backend.md) | 2026-12-31 | 📝 Proposed 2026-12-31 — awaiting Arpan | Place suggestions come from Google through our backend; the place id is stored, and Maps is linked only from an id or an address · rejected Google's browser script and a paid details call | `V62`, `PlaceSuggestionService.java`; [spec](../specs/2026-09-17-event-location-autocomplete.md) |
| [ADR-041](ADR-041-the-planner-is-given-the-students-facts.md) | 2026-12-31 | 📝 Proposed 2026-12-31 — awaiting Arpan | The server sends the planner the student's profile, clubs and events with every message · rejected tools the model calls to look them up | `PlannerRetrievalService.java`; [spec](../specs/2026-12-31-planner-answers.md) |
| [ADR-042](ADR-042-the-import-drafts-what-it-is-not-sure-of.md) | 2026-12-31 | 📝 Proposed 2026-12-31 — awaiting Arpan | The Instagram import never makes a club; an event with no certain club, or no time or place, is an event draft, which may have no club · rejected a review queue of its own | `V63`, `InstagramClubMatcher.java`; [spec](../specs/2026-12-31-instagram-review-drafts.md) |

## Waiting to be written

Each of these constrains future work and has a real alternative, which is the
`adr.md` bar. None is recorded anywhere durable today — they sit in a queue item
or a bug that will be closed and lost.

| Decision | Forced by | Where it sits today |
|---|---|---|
| Whether to adopt shadcn/ui alongside the bespoke Tailwind v4 tokens | New UI surfaces keep re-deciding it per component | Nowhere |
| The deployment target and container registry | Elastic Beanstalk config exists under `docker/`; nothing is provisioned | [`CampusVibe_AWS_Deployment_Guide.md`](../architecture/CampusVibe_AWS_Deployment_Guide.md), as a plan rather than a decision |

---

## Decided without an ADR

Recorded where the decision was made rather than here, because each was forced
by a defect rather than chosen between attractive alternatives. Listed so a
later session does not read the silence as *nobody decided*.

- **`saveAndFlush`, never `save`, in `ClubService`** — [BUG-034](../bugs/fixed_bugs.md#bug-034).
  `indexClub` writes through `JdbcTemplate`, which neither flushes the persistence
  context nor checks its update count, so an unflushed insert silently indexed
  nothing.
- **Set a club's taxonomy *before* `saveAndFlush`, rather than tagging the
  returned instance after** — [BUG-037](../bugs/fixed_bugs.md#bug-037). The
  reordering was chosen over re-tagging because `Club.id` is assigned, so `save`
  goes through `em.merge()` and returns a *different* managed instance; the
  argument stays detached. The underlying id strategy is [ADR-002](ADR-002-club-id-is-an-assigned-slug.md).
- **The backend JVM's locale and time zone are pinned: surefire and failsafe
  `argLine` in `backend/pom.xml`, `JAVA_TOOL_OPTIONS` in `backend/Dockerfile`** —
  [BUG-001](../bugs/bugs.md#bug-001). Search weights formatted into SQL under
  a `fr_CA` locale silently dropped the semantic leg. Tests run in the host JVM,
  where Testcontainers containerises only Postgres, and the running container was
  en_US only through its base image. The rejected alternative, the forbiddenapis
  plugin, would have flagged about 90 message-formatting calls with no other risky
  one among them. Recorded in [the spec](../specs/2026-09-14-search-relevance-and-results.md)
  and `rules/ci-and-build.md`.
- **`ROLE_CLUB_ADMIN` deleted outright in `V14`** —
  [`user-roles.md`](../architecture/user-roles.md), which records the rejected
  option and its cost: a role claim in a JWT outlives the access it names, so a
  removed administrator keeps working access until their token expires.
