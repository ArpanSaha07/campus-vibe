# CampusVibe Knowledge Base

**Start here.** This folder holds what the code does and why it is shaped that
way. If you are about to change a subsystem, read its document first — it exists
so you do not have to re-derive reasoning that was already worked out, and so you
do not undo a constraint whose purpose is not visible in the code.

Last updated: **2026-12-30**

```
docs/
├── README.md             this index
├── STATUS.md             where the project is now — read first, refreshed by /wrap-up
├── product.md            what the product is meant to do, area by area — shipped vs planned
├── frontend/             the design: guidelines, component map, UX review
├── architecture/         implementation docs — living, describe the code as it is today
├── decisions/            ADRs — dated, frozen, describe one choice at the moment it was made
│   └── README.md         the ADR index, and the decisions still waiting to be written
├── reviews/              product reviews — dated snapshots of one area, never updated
├── specs/                one spec per unit of work, agreed before the code
├── TODO/                 the backlog (todo.md) and the record of finished work
└── bugs/                 the defect log, open and fixed
```

**[`product.md`](product.md) answers a different question from everything else
here.** The architecture docs say how a subsystem works and why; `product.md`
says whether a feature is something we have, something we decided to build, or
neither — the question that otherwise gets answered by guessing.

**Not everything lives here.** [`.claude/rules/`](../.claude/rules/) holds seven
short, path-scoped files that Claude Code loads **automatically when you read a
matching source file**, so the traps for a subsystem arrive with the code rather
than waiting to be looked up. They stay in `.claude/` because only files there
load that way ([ADR-025](decisions/ADR-025-knowledge-base-lives-in-docs-claude-keeps-the-wiring.md));
any other agent should open the rule whose `paths:` match the code it edits. A doc explains a subsystem; a rule is the handful
of lines you must not get wrong while editing it. If you find yourself writing a
paragraph in a rule, it belongs in a doc instead.

Written and maintained under
[`implementation-docs`](../.claude/skills/implementation-docs/SKILL.md) (docs) and
[`adr.md`](../.claude/skills/implementation-docs/adr.md) (decisions). **Adding a document
without adding its line here makes it invisible** — nobody reads a folder, they
read an index.

**Every doc carries a `**Code as of:**` stamp** naming the commit its claims were
last checked against. `never` means it has not been reconciled with the code —
read it with the suspicion its own banner asks for. `node scripts/check-docs.mjs`
reports which docs are behind, and which areas changed without their doc
changing; the pre-push hook runs it as a notice and never blocks.

---

## Architecture — implementation docs

| Document | Covers | State |
|---|---|---|
| [`api-and-caching.md`](architecture/api-and-caching.md) | The `apiFetch` boundary, the three frontend data paths, Next's data cache and the rule that per-user data never enters it, the `@EntityGraph` N+1 fix, error-status mapping, stable event slugs and numeric redirects · **plus the storage-layer model: what owns what, where new data belongs, and why a client query library is deferred** | ✅ Live · read from the code and measured |
| [`ci-cd-pipeline.md`](architecture/ci-cd-pipeline.md) | GitHub Actions: the `ci.yml` orchestrator, the four reusable component workflows, tiering, the `ci-success` gate, CodeQL, Dependabot, `.dockerignore` · plus local CI parity (`scripts/verify.mjs`, `.githooks/pre-push`) | ✅ Conforms · **but nothing has run on GitHub yet** |
| [`dev-script.md`](architecture/dev-script.md) | Infisical dev /backend and /frontend runtime injection, safe migration from `.env`, port/DB checks, Maven builds, Watch and offline teardown; [scope](specs/2026-12-29-infisical-local-development.md) | Local Infisical setup complete, confirmed by Arpan 2026-12-29; startup, HTTP health and Watch verified |
| [`llm-api-key-management.md`](architecture/llm-api-key-management.md) | Backend API key boundaries; local CLI reads Infisical dev /backend, production syncs prod /backend to encrypted SSM Parameter Store → EB | ⚠ Unverified against the standard |
| [`club-administration.md`](architecture/club-administration.md) | Club owners and admins: the `club_admin_assignments` model, the one-owner invariant, why `ROLE_CLUB_ADMIN` was deleted, per-request authorisation, and the `/manage/[clubId]` dashboard · the club-scoped workflows `user-roles.md` points at for detail** | ✅ Live · items 1–5 and 7–10 of the governance spec |
| [`club_admin_governance.md`](architecture/club_admin_governance.md) | The governance **specification** — administrator lifecycle, official-email trust anchor, invitations, ownership transfer and recovery, audit logs, notifications. Written before the code; items 6 and 11–15 are still unbuilt | 📐 **Superseded spec** — items 1–5 and 7–10 built; `club-administration.md` describes reality |
| [`user-roles.md`](architecture/user-roles.md) | The role model: two platform roles (`ROLE_USER`, `ROLE_ADMIN`) in the JWT, two club roles in `club_admin_assignments`, why they are stored and checked differently, and the platform-admin bypass | ✅ Live · rewritten from the code 2026-08-18 |
| [`authentication.md`](architecture/authentication.md) | Passwordless sign-in: Google or an emailed code, Turnstile, the httpOnly session cookie and its 15-minute JWT, sign-out that remembers or forgets, the Google-only rule for platform admins · what each sign-in failure means · **9 known gaps** | ✅ Live · rewritten from the code 2026-12-28 · **not security-reviewed** |
| [`ai-planner.md`](architecture/ai-planner.md) | The AI planner end to end: the `/planner` chat page and its layout-level provider; the backend that keeps 15 chats and 15 messages a day, retrieves only events that have not ended, sends the student's profile, clubs and own events, streams the intro out of one strict-JSON completion and keeps only picks it offered; the agent loop that follows, RSVPs, saves and offers a calendar link through server-validated tools; what is stored, counted or refunded for each outcome | ✅ Written with the code · answers unit 2026-12-31, tested against a scripted model only |
| [`user-profiles.md`](architecture/user-profiles.md) | Profile content and email preferences: why the profile is its own table rather than columns on `users`, why the write is a full-replace PUT and what that demands of the frontend, the slug-keyed interest catalogue and its foreign key, and the two places a social link is checked · **7 known gaps, incl. two visibility switches that currently control nothing** | ✅ Live · written with the code 2026-08-20 |
| [`instagram-import.md`](architecture/instagram-import.md) | The Instagram auto-import: twice-daily story and daily post fetch through the Apify gateway, Claude reading every image and caption and deciding what is an event, publish rules, duplicate merging and enrichment, matching to existing clubs, drafts for what is unclear and the uncropped poster | ✅ Written with the code 2026-11-25 · branch Gabriel, not yet reviewed |
| [`search.md`](architecture/search.md) | Why hybrid semantic search (embeddings in pgvector + keyword rank) rather than the alternatives | ⚠ Pre-implementation design note |
| [`aws-deployment.md`](architecture/aws-deployment.md) | Production packaging for Elastic Beanstalk: the second Dockerfile and why it exists, `scripts/package-eb.mjs`, the JVM sizing for a 1 GiB instance, the PostgreSQL 15 pin, and the HTTPS-without-an-ALB resolution | ⚠ **Phase 1 only** · packaging verified locally; nothing runs on AWS yet |
| [`CampusVibe_AWS_Deployment_Guide.md`](architecture/CampusVibe_AWS_Deployment_Guide.md) | The AWS plan of record: target architecture and the six phases — packaging, RDS, S3, Elastic Beanstalk, the Vercel/Cloudflare front, CI/CD — written to be followed in order | 📐 **Plan, not as-built** · `aws-deployment.md` records what exists |
| [`connecting-rds.md`](architecture/connecting-rds.md) | Runbook 1 of 4 — RDS PostgreSQL: the self-managed password, removing the personal-address rule, a Session Manager path to a private database, the pgvector check, the connection string, moving the repo to PostgreSQL 18 | 📋 Checklist · account read 2026-09-12 |
| [`connecting-elastic-beanstalk.md`](architecture/connecting-elastic-beanstalk.md) | Runbook 2 of 4 — cleanup and cost, the health check path, HTTPS with ACM on the ALB, the redirect, **the exact environment property table**, the first deploy and end-to-end checks | 📋 Checklist · account read 2026-09-12 |
| [`connecting-github-oidc.md`](architecture/connecting-github-oidc.md) | Runbook for automated backend deploys — the GitHub OIDC provider, the `CampusVibe-GitHub-Deploy-Backend` trust and narrow policy, the `Production` Environment and `AWS_DEPLOY_ROLE_ARN` ([ADR-028](decisions/ADR-028-backend-deploys-as-a-ci-built-source-bundle.md)) | 📋 Checklist · not yet done in the account, 2026-12-05 |
| [`connecting-s3.md`](architecture/connecting-s3.md) | Runbook 3 of 4 — the bucket property and CORS removal (both done 2026-09-12), why the role holds `ListBucket`, the nginx body limit, the duplicate policy, verifying the first upload | 📋 Checklist · account changed 2026-09-12 |
| [`email-notifications.md`](architecture/email-notifications.md) | Event reminders, new events from followed clubs, the weekly digest and club request answers: how to turn them on, the one statement that honours the switches and stops duplicates, and unsubscribing signed out · **5 known gaps** | 🟡 Built 2026-12-29, off until Arpan turns it on |
| [`connecting-ses.md`](architecture/connecting-ses.md) | Runbook 4 of 4 — code gates first, domain identity and DKIM at Namecheap, MAIL FROM on `bounce.`, DMARC, production access, SMTP credentials under ADR-013, and the records Private Email needs by hand | ✅ Connected 2026-12-28 |
| [`terraform.md`](architecture/terraform.md) | Terraform in `infra/terraform/`: import-first adoption, S3 state outside its own bucket, what is deliberately not modelled, why Elastic Beanstalk stays out, the guard, and the profile trap | ✅ Live for the media bucket · 2026-11-29 |
| [`pausing-production.md`](architecture/pausing-production.md) | Runbook — switching production off to save money and back on: the Auto Scaling group to zero, stopping RDS and its 7-day auto-start, the resume order, health checks and what to read when it does not come back | 📋 Runbook · written 2026-10-01 |
| [`pausing-production-checklist.md`](architecture/pausing-production-checklist.md) | The copy-paste version of the runbook above: pause, resume in order, then the five checks that production is back; the runbook stays the source of truth | 📋 Checklist · account read 2026-11-17 |
| [`connecting-beanstalk-to-rds.md`](architecture/connecting-beanstalk-to-rds.md) | The security-group walkthrough that lets the Elastic Beanstalk instance reach RDS on 5432 | ✅ Done in the account, 2026-09-12 |

**On the ⚠ marks.** These predate the documentation standard and were moved into
this folder on 2026-08-06 without being re-verified against the code. Each
carries a banner saying exactly what is and is not trustworthy about it. They
were moved rather than left scattered because one folder that is honestly
labelled beats four loose files nobody knows to look for. Rewriting them is
tracked in [`todo.md`](TODO/todo.md) under **Docs**. `authentication.md` was
the first of them to be done, on 2026-08-15, `user-roles.md` the second, on
2026-08-18; `llm-api-key-management.md` and `search.md` remain.

**Not yet written:** the Docker development environment (the `compose watch` and
multi-stage Dockerfile work), the frontend architecture beyond its data layer,
and the club/event domain model.

## Frontend: the design

| Document | Covers | State |
|---|---|---|
| [`frontend/README.md`](frontend/README.md) | Where the look is declared, and which pages still wait for a design of their own | ✅ Live · 2026-12-29 |
| [`frontend/design-guidelines.md`](frontend/design-guidelines.md) | The *Dance Floor* design: colours, type, components, wording, checks. Binding on all UI work | ✅ Live · 2026-12-29 |
| [`frontend/component-map.md`](frontend/component-map.md) | Every frontend component, who uses it, and where a new one goes | ✅ Live · 2026-12-29 |
| [`frontend/ux-review.md`](frontend/ux-review.md) | Whether students can find what matters, checked before the build | Snapshot · 2026-12-29 |

## Decisions — ADRs

| Document | Decides | Status | Reopens when |
|---|---|---|---|
| [`ADR-001`](decisions/ADR-001-three-taxonomy-vocabularies.md) | Seven decisions on how this platform names things: three vocabularies, one shared topic list behind student interests, club tags **and** event topics, 13 club categories, 22 events-only formats · **events get no category taxonomy at all** · what that costs and when to reopen it | 📝 Proposed 2026-08-20 — awaiting Arpan | Nothing yet — still awaiting a decision. Its own header records when to reopen the taxonomy. |
| [`ADR-002`](decisions/ADR-002-club-id-is-an-assigned-slug.md) | Whether `Club.id` stays an assigned slug and gains `Persistable`, moves to a surrogate generated id, or is left alone with a rule · the `em.merge` trap that has now cost two bugs in one method | 📝 Proposed 2026-09-07 — awaiting Arpan | Whenever `save` on a club is touched. Not yet decided, so nothing reopens — it is waiting to be settled. |
| [`ADR-003`](decisions/ADR-003-tomcat-pinned-beyond-the-boot-bom.md) | Pinning `<tomcat.version>` past the Spring Boot BOM rather than migrating to Boot 4 or suppressing the scanner · the condition for removing the override | 📝 Proposed 2026-09-07 — already shipped in `backend/pom.xml` | A parent POM manages Tomcat 10.1.58 or newer, at which point the override comes out. `rules/ci-and-build.md` carries it. |
| [`ADR-004`](decisions/ADR-004-two-paths-create-a-club.md) | How a club comes into being: an admin creates and owns, or a user proposes and approval installs them as owner · why open creation and admin-only creation were both rejected · what a club being born owned forecloses | ✅ Accepted 2026-09-10 | A student waiting on review becomes the complaint, or one admin becomes the bottleneck — the fix is auto-approval under a trust signal, **not** open creation · **notifications exist**, at which point *nothing tells the requester* becomes a bug. `rules/backend-clubs.md` + `todo.md`. |
| [`ADR-005`](decisions/ADR-005-club-proposal-is-its-own-table.md) | Where a club proposal lives before approval · the four filter sites a status column on `clubs` would have needed, and what happens when one is missed · slug reservation and the re-check | ✅ Accepted 2026-09-10 | A field is added to `ClubCreateRequest` and not to the proposal — **one is a bug, two means unifying the shapes**, and the count is at one and a half · a reviewer needs a preview of the club page. `rules/contracts.md` (loads on both records) + `rules/backend-clubs.md`. |
| [`ADR-006`](decisions/ADR-006-official-email-verified-only-by-round-trip.md) | What *verified* means for a club's official email, and why an administrative write is not it · the two rules binding on code shipping before the round trip exists | ✅ Accepted 2026-09-10 | **SES lands** — the trigger to build the round trip, and the point the deferral is spent · anyone proposes a *mark as verified* control or bulk-marking, which is the rejected option renamed. `rules/backend-clubs.md` + `todo.md`. |
| [`ADR-007`](decisions/ADR-007-uploaded-media-is-streamed-by-the-api.md) | How an uploaded image reaches a browser: the API streams it, addressed by **index** rather than by key, behind a same-origin `/media/**` rewrite · why an uploaded SVG is never served as `image/svg+xml` · rejected presigned URLs and a public bucket | 📝 Proposed 2026-09-09 — awaiting Arpan | A second media consumer appears (events, avatars), or S3 becomes reachable from the browser — presigned URLs were rejected because `FakeS3` cannot presign, which changes if the store does. |
| [`ADR-008`](decisions/ADR-008-netty-pinned-beyond-the-boot-bom.md) | Pinning `<netty.version>` past the Boot BOM rather than excluding the unused async S3 client netty arrives through · the same lever ADR-003 uses for Tomcat | 📝 Proposed 2026-09-11 — awaiting Arpan | A parent manages netty 4.1.137 or newer · a second netty advisory fails the gate · anything adds an `S3AsyncClient`. `rules/ci-and-build.md` carries it. |
| [`ADR-010`](decisions/ADR-010-uploads-stream-through-the-api.md) | How an uploaded image gets *into* S3 — the API streams it, as ADR-007 has the API stream it out · why presigned `PUT` would undo the BUG-039 content check rather than merely change where bytes go · `reference.md` §9 recorded as decided-against, not unbuilt | ✅ Accepted 2026-09-12 | Media grows past 5MB items · upload traffic is a measurable share of backend memory. Then it is presigned or CDN URLs for **all** media at once, not one kind. `rules/aws-handling.md` + `s3-media/SKILL.md`. |
| [`ADR-011`](decisions/ADR-011-minio-replaces-fakes3.md) | What stands in for S3 outside production: MinIO, with `FakeS3` and the commented `adobe/s3mock` block both deleted · why a stub that was *sufficient* was still the wrong answer — the production branch of `S3Config` had never executed · the three things that ride along: `aws.s3.mock` deleted, the traversal guard moved, `commons-io` dropped | ⛔ Superseded by ADR-026 (2026-11-24) | A developer cannot run Docker · MinIO and real S3 disagree about something this code leans on · LocalStack arrives for SES, at which point two emulators is one too many. `s3-media/SKILL.md`. |
| [`ADR-012`](decisions/ADR-012-one-media-bucket-with-prefixes.md) | One media bucket separated by key prefix, settling the code side of [BUG-051](bugs/fixed_bugs.md#bug-051)'s four-way disagreement between code, environment, IAM and plan · why two properties pointing at one bucket was rejected as the fix that regenerates the bug | ✅ Accepted 2026-09-12 | A media kind needs a different policy, retention or audience — a prefix condition first, a second bucket only once that condition is in more than one policy · a shared staging environment, which is a different axis. `rules/aws-handling.md`. |
| [`ADR-013`](decisions/ADR-013-ses-mail-over-smtp-credentials.md) | Production mail goes over SES SMTP with SMTP credentials rather than the SES API through the instance role · the one named exception to the no-access-keys rule, and the fence around it | 📝 Proposed 2026-09-12 — awaiting Arpan | A second environment · the key is suspected leaked · per-message tracking is wanted · Secrets Manager or the SES SDK arrives for another reason. `rules/aws-handling.md`. |
| [`ADR-014`](decisions/ADR-014-one-embedding-call-per-search-via-the-cache.md) | One embedding call per search, by joining an in-flight query in `QueryEmbeddingCache` rather than adding a combined search endpoint | 📝 Proposed 2026-09-14 — awaiting Arpan | Dropdown users hit the search rate limit · a third search target joins the dropdown · the backend runs more than one instance. No rule yet: triggers are mirrored into `rules/` on acceptance. |
| [`ADR-015`](decisions/ADR-015-event-banner-is-the-first-photo.md) | An event's banner is its first photo, chosen by the club and live on the event page · ten photos per event · order stored in `sort_order` with a deferred unique key · the platform-approval flow narrowed to the homepage carousel | 📝 Proposed 2026-09-15 — awaiting Arpan | The homepage carousel request is built — it needs its own pointer, not position 0 · a gallery order separate from the banner. `rules/backend-clubs.md`, `rules/db-migrations.md`. |
| [`ADR-016`](decisions/ADR-016-media-urls-versioned-by-key-hash.md) | Media URLs carry a hash of their stored key as the last path segment, so a changed image gets a new URL · why not `?v=`, uncached responses, or keys in URLs | 📝 Proposed 2026-09-15 — awaiting Arpan | Media moves behind a CDN or presigned URLs · Next changes its rule on query strings for local images. `rules/frontend.md`. |
| [`ADR-017`](decisions/ADR-017-api-https-through-cloudfront-not-a-load-balancer.md) | Retiring the load balancer: API HTTPS through CloudFront in front of a single-instance environment, origin locked to the CloudFront prefix list · why Let's Encrypt on the instance and Cloudflare were rejected · the eight-step order, with `ClientIpResolver` fixed first, and the rollback | ✅ Accepted 2026-09-22 · built 2026-11-07 | `rules/aws-handling.md`: a second instance is needed · deploy downtime becomes user-visible · traffic nears CloudFront's free tier · a review requires an encrypted origin leg. |
| [`ADR-018`](decisions/ADR-018-google-renders-and-styles-its-own-button.md) | The Continue with Google control is Google’s own button, rendered and styled by GIS · why the hidden-button click proxy had to go, and why an invisible overlay and the OAuth code flow were rejected | ✅ Accepted 2026-09-15 | Google changes the button API or GIS is deprecated · the design rejects the mismatch in the auth modal (the overlay is the recorded fallback) · a surface needs a control the button API cannot express. `rules/frontend.md`. |
| [`ADR-019`](decisions/ADR-019-planner-answer-is-intro-plus-typed-picks.md) | A planner answer is an intro plus typed picks of one kind, not prose with inline markers · why the layout is rendered from data, and what streams | ✅ Accepted 2026-09-16 | An answer needs two rows · the provider cannot return structured picks after a streamed intro. `docs/architecture/ai-planner.md`. |
| [`ADR-020`](decisions/ADR-020-event-attendable-until-its-end-time.md) | An event is still attendable until its required end time, at most 14 days after its start, one definition everywhere · why not a default duration or an optional end | ✅ Accepted 2026-09-16 | A club needs an event longer than 14 days · events outside Montreal's zone · event lifecycle status lands. `rules/backend-clubs.md`, `rules/frontend.md`. |
| [`ADR-021`](decisions/ADR-021-planner-streams-its-intro-out-of-strict-json.md) | The planner gets intro and picks from one streamed completion with a strict JSON schema, decoding the intro out of the partial JSON · why two calls and a delimited text-then-JSON reply were rejected | 📝 Proposed 2026-09-16 — awaiting Arpan · *one call per message* superseded by ADR-023 | A second provider cannot stream a strict schema in property order · streaming each reason becomes a request · the answer log shows answers failing to parse or dropping picks. `docs/architecture/ai-planner.md`, `rules/backend-java.md`. |
| [`ADR-022`](decisions/ADR-022-spring-webmvc-cves-excepted-until-boot-4.md) | Two Spring MVC CVEs excepted from the Trivy gate, scoped by id, package version and an expiry date, until Spring Boot 4 · why no version override exists on Boot 3.5, and why paid 6.2 support and a red gate were rejected | ✅ Accepted 2026-11-07 | View rendering arrives in the backend · the 2026-12-31 expiry arrives without Boot 4 · Spring publishes a free 6.2.x fix · Spring's advisories rate either CVE higher. `rules/backend-java.md`, `rules/ci-and-build.md`. |
| [`ADR-023`](decisions/ADR-023-planner-acts-through-server-validated-tool-calls.md) | The planner acts on the account through a bounded tool loop ahead of its streamed answer, every argument validated by the server and fenced to this turn's candidates and the student's own · why actions inside the strict answer and a provider-hosted agent runtime were rejected | ✅ Accepted 2026-11-16 | An action that cannot be undone, costs money or reaches another person · tool rounds need more than 4 or delay the first text noticeably · a provider without streamed tool calls · a prompt-injected action seen in production. `docs/architecture/ai-planner.md`, `rules/backend-java.md`. |
| [`ADR-024`](decisions/ADR-024-teammate-prs-into-develop-guided-not-gated.md) | A teammate's PRs go into `develop`, hard-gated only by `CI`, one approval and code owners, with Arpan bypassing · spec approval, title, template, size and branch names guide rather than block · why a CI spec gate, blocking checks and a staging backend were rejected | 📝 Proposed 2026-11-23 — awaiting Arpan | A merged PR built against an unapproved spec · warnings routinely ignored · a second teammate or another person with merge rights. `docs/architecture/ci-cd-pipeline.md`, `rules/ci-and-build.md`. |
| [`ADR-027`](decisions/ADR-027-infrastructure-as-code-with-terraform.md) | Terraform describes the AWS infrastructure, state in S3, existing resources adopted by import one group at a time · resources Elastic Beanstalk creates never imported · applies are Arpan's · why CloudFormation/CDK and console-plus-runbooks were rejected | ✅ Accepted 2026-11-29 | A plan proposes an unintended replacement · Elastic Beanstalk is replaced · a teammate or CI needs to apply. `rules/aws-handling.md` + `todo.md`. |
| [`ADR-028`](decisions/ADR-028-backend-deploys-as-a-ci-built-source-bundle.md) | How the backend reaches production automatically: a CI-built Elastic Beanstalk source bundle, not an image from a registry · why ECR, GHCR and staying manual were rejected | ✅ Accepted 2026-12-06 | The PR gate builds and scans `deploy/eb/Dockerfile` · a deploy fails on the Docker Hub base pull · a second instance · the backend leaves EB. `rules/ci-and-build.md`. |
| [`ADR-029`](decisions/ADR-029-functional-sse-cve-excepted-until-boot-4.md) | A third Spring MVC CVE fixed by moving to Boot 4 first · why the scoped exception and a later expiry were rejected | ✅ Accepted 2026-12-27 | A new CRITICAL has no fix on the supported Boot line. `rules/ci-and-build.md`. |
| [`ADR-030`](decisions/ADR-030-spring-boot-4-1-with-jackson-2-defaults.md) | The backend on Spring Boot 4.1 and Jackson 3, keeping Jackson 2's JSON behaviour · why not 4.2, the Jackson 2 bridge, or Jackson 3's stricter defaults · the parity evidence | ✅ Accepted 2026-12-27 | 4.1 nears end of support, 2027-07-31 · stricter JSON input is wanted. `rules/backend-java.md`, `rules/ci-and-build.md`. |
| [`ADR-031`](decisions/ADR-031-passwordless-sign-in-google-or-emailed-code.md) | Sign-in without passwords: Google or an emailed code, with Turnstile · why passwords, emailed links and an optional password were rejected | ✅ Accepted 2026-12-27 | Codes arrive late or not at all · passkeys are wanted · payments or a formal assurance level. `rules/backend-java.md`. |
| [`ADR-032`](decisions/ADR-032-session-in-an-httponly-cookie.md) | The session as a revocable httpOnly cookie with a 15-minute JWT · why a longer JWT and a cookie on every endpoint were rejected | ✅ Accepted 2026-12-27 | Server rendering must know who is signed in · the site and API leave their shared parent domain · a stolen session. `rules/backend-java.md`. |
| [`ADR-033`](decisions/ADR-033-one-design-system-on-every-page.md) | One design system on every page, declared once · why keeping the old one beside it and one set with two themes were rejected | 📝 Proposed 2026-12-29 — awaiting Arpan | A light theme is wanted · a page needs something the set does not have. `rules/frontend.md`. |
| [`ADR-034`](decisions/ADR-034-local-secrets-through-native-infisical-cli.md) | Infisical: native CLI/in-memory dev Compose snapshot; existing production Secret Syncs to SSM Parameter Store → EB and Vercel Production | Accepted 2026-12-29; implementation verified | Infisical in CI, changes to production sync/refresh, local SDK/machine credentials, unsupported CLI platforms or new secret folders/service keys. `rules/ci-and-build.md` + infrastructure queue. |
| [`ADR-035`](decisions/ADR-035-closing-an-account-deletes-the-person.md) | Closing an account deletes the person, and the club keeps its history | Proposed 2026-12-29 | Someone closes an account by mistake and asks for it back. |
| [`ADR-036`](decisions/ADR-036-a-platform-admin-deletes-a-club-for-good.md) | A platform admin deletes a club for good, with its events | Proposed 2026-12-30 | A club is deleted by mistake, or owners ask to delete or pause their own. `rules/backend-clubs.md`. |
| [`ADR-037`](decisions/ADR-037-event-pages-use-stored-title-and-random-slugs.md) | Event pages use a stored slug: the title and six random characters | Approved 2026-12-30 | Organizers need to edit the URL, or numeric ids must leave the API too. |
| [`ADR-038`](decisions/ADR-038-event-drafts-live-in-their-own-table.md) | Event drafts are rows in their own table, not events with a status | Proposed 2026-12-31 | Clubs ask to take an event down for a while and keep who is going. |
| [`ADR-039`](decisions/ADR-039-a-repeating-event-is-one-event-per-date.md) | A repeating event is one event per date, for up to a year | Proposed 2026-12-31 | Clubs repeat events for longer than a year, or on several days a week. |
| [`ADR-040`](decisions/ADR-040-place-suggestions-through-our-backend.md) | Google place suggestions go through our backend | Proposed 2026-12-31 | The free 10,000 requests a month run out, or a page needs a map. |
| [`ADR-041`](decisions/ADR-041-the-planner-is-given-the-students-facts.md) | The server sends the planner the student's profile, clubs and events | Proposed 2026-12-31 | 15 candidates are too few, or `PlannerIntent` often misreads students. |
| [`ADR-042`](decisions/ADR-042-the-import-drafts-what-it-is-not-sure-of.md) | The Instagram import makes no clubs, and drafts what it is not sure of | Proposed 2026-12-31 | The admin list grows faster than anybody clears it. |

**That file holds seven decisions rather than one**, against `adr.md`'s
one-per-file rule, and says in its own header why: they are a single
interlocking choice about one taxonomy, and the argument for each is the
argument for the others. A reversal of any one of them gets its own numbered
ADR.

**[`decisions/README.md`](decisions/README.md) indexes that folder** — the
records above, the four decisions still waiting to be written and what forces
each, and the ones settled inside a bug write-up rather than an ADR. Read it
before changing architecture, so a choice already made is not quietly remade.

---

## Reviews — dated snapshots

Neither living docs nor decisions. A review reads one area of the product
against the code on one day and says what is missing, so the gaps are counted in
one place instead of being rediscovered one at a time. **A review is never
updated** — it is true as of its date and its stamp says so. Work it finds
belongs in [`todo.md`](TODO/todo.md), which is still the only queue.

| Review | Covers |
|---|---|
| [`2026-09-10-club-and-event-management.md`](reviews/2026-09-10-club-and-event-management.md) | Club and event management, the two dashboards and the notification layer under them: 27 gaps with the `file:line` for each, marked queued or new, plus 11 product decisions that block them. Written against `10efaa8` |

---

## Beside the docs, in this folder

Knowledge and work, but not implementation docs.

| Where | What it holds |
|---|---|
| [`STATUS.md`](STATUS.md) | Where the project is *now* — what is next, the blocking bugs, the traps, the last ten shipped. Printed at session start, refreshed by `/wrap-up`. Orient from this, not from `todo.md`. |
| [`specs/`](specs/README.md) | One spec per feature, agreed before the code is written. |
| [`TODO/todo.md`](TODO/todo.md) | The backlog, P0–P3. Not knowledge — work. |
| [`bugs/bugs.md`](bugs/bugs.md) · [`fixed_bugs.md`](bugs/fixed_bugs.md) | The defect log. Evidence standard for the whole `docs/` tree: claims cite `file:line`. |

## Standards that live in `.claude/`

Claude Code's own wiring, listed here so this index stays the one place to
start.

| Where | What it binds |
|---|---|
| [`.claude/CLAUDE.md`](../.claude/CLAUDE.md) | The overview, the stack choices with consequences, the map and the hard rules. Loaded every session. |
| [`.claude/rules/`](../.claude/rules/) | Seven path-scoped files that load with the code they govern. A trap belongs here; a paragraph belongs in a doc. |
| [`.claude/skills/database-lifecycle/`](../.claude/skills/database-lifecycle/SKILL.md) | Flyway migrations, seeding, data ownership. Mandatory for any schema change. |
| [`.claude/skills/llm-integration/`](../.claude/skills/llm-integration/SKILL.md) | OpenAI clients, prompts, key handling, rate limiting. |
| [`.claude/skills/s3-media/`](../.claude/skills/s3-media/SKILL.md) | Club logos, event banners and profile images on S3: the private-bucket presigned model, object keys, credentials — and where the shipped code still departs from it. `reference.md` beside it is the full 38-section security model. |
| [`.claude/skills/start/`](../.claude/skills/start/SKILL.md) · [`wrap-up/`](../.claude/skills/wrap-up/SKILL.md) | The two ends of a unit of work: orient and agree a spec before code, record and verify after. |
| [`.claude/skills/frontend-design/`](../.claude/skills/frontend-design/SKILL.md) | Visual design method for new or reshaped UI. |
| [`.claude/skills/implementation-docs/`](../.claude/skills/implementation-docs/SKILL.md) | This knowledge base's own format. |

`commit-message.md` and `pr-body.md` appear in `.claude/docs/` when `/generate-commit-message` and `/open-pr` run. They
are scratch files, gitignored, and not part of the knowledge base.
