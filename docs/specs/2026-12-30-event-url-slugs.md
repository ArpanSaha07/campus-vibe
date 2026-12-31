# Readable, stable event URLs

**Status:** shipped · **Date:** 2026-12-30 · approved by Arpan in chat before implementation

## Goal

Every event has a stored public slug such as `/events/mcgill-trivia-night-k7m4qx`.
New links use that slug and existing numeric page links permanently redirect to it.
Today the event has a generated numeric id (`backend/src/main/java/com/campusvibe/event/Event.java:22`)
and the page resolves that id (`frontend/app/(main)/events/[eventId]/page.tsx:40`).

## Out of scope

Custom editable slugs, date or club prefixes, changing primary keys, removing numeric
ids from API responses or media URLs, changing management routes, and deployment.
This removes the visible sequence from public page links, not from every API surface.

## Decisions taken

- Arpan requested implementation of the recommendation in this conversation: a title
  prefix plus six random lowercase letters/digits on every event, independent of its id.
- Lowercase and hyphenate the title, normalize accents and remove punctuation; limit
  the title portion to 40 characters at a word boundary. Store the result once so
  title/date edits preserve shared URLs. Record the choice in [ADR-037](../decisions/ADR-037-event-pages-use-stored-title-and-random-slugs.md).
- Backfill existing events and preserve numeric links through permanent redirects.
- Use `event` when normalization leaves no title;
  cut a single overlong word at 40 characters. Look up the complete stored slug.
- Add a unique, non-null slug column through a new migration; handle collisions
  safely under concurrent creation with bounded retries. Preserve existing ids and relations.
- Expose the slug in `EventDTO`, its frontend types and both contract assertions.
  Generate it for manual creation, Instagram imports and development seed events.
  Imports already create through `EventService` (`backend/src/main/java/com/campusvibe/instagram/InstagramPublishService.java:123`).
- Update all public links: cards, home hero, search, planner, My events,
  notifications, invitations, create-success navigation, and canonical metadata.
  Unknown ids/slugs must return 404; backend failures must not become redirects.
- Deploy the backend and backfill before the frontend, then invalidate public event
  caches so pre-slug DTOs do not generate broken links. Deployment remains Arpan's.

## Open questions

Arpan approved this spec and ADR-037 in chat on 2026-12-30. No outstanding product
choices. The complete automated suite passes, including PostgreSQL integration
tests. Arpan also authorized wrap-up, commit, push and a PR into `main`.

## Files expected to change

- `backend/src/main/java/com/campusvibe/event/`: entity, slug generation/lookup,
  service, repository, DTO and mapper; related event integration tests.
- V54 is a Java Flyway migration under `backend/src/main/java/db/migrations/`,
  so the backfill uses Java normalization without a database extension. SQL and
  Java share migration numbering. Lint, immutability guards and CI counts include
  both locations. `DevDataSeeder` currently creates clubs only and needs no change.
- `contracts/api-dto-fields.json`, backend contract tests,
  `frontend/app/__tests__/api-contract.test.ts`, types and adapters.
- `frontend/app/(main)/events/[eventId]/page.tsx`, `app/lib/event.tsx`, a shared
  event-path helper, and event-link consumers identified above with regression tests.
- `docs/architecture/api-and-caching.md`, mapped to the event domain, frontend
  data boundary and contracts by `scripts/docs-map.json:93`; inspect mapped
  planner/import docs if their implementations require changes.
- `docs/decisions/README.md` and ADR-037; relevant rules reviewed during implementation.

## Verification

- `node scripts/verify.mjs --all --full` from the repository root, including both
  DTO contract suites; report any environment blocker without bypassing checks.
- `node scripts/check-docs.mjs` and `node scripts/check-links.mjs`.
- Test normalization, punctuation/accents, empty normalized titles, length bounds,
  duplicate titles, forced collisions/concurrent inserts, backfill preservation,
  and slug stability after edits, including imported events.
- Test slug lookup, unknown slug/id 404, permanent numeric redirect and canonical
  metadata; verify cards, search, planner, notifications and invite links use slugs.
- Start through `node scripts/dev.mjs --jar`; manually open a new slug and an old
  numeric link, edit its title and date, and confirm RSVP/save and management still work.

## Verification results - 2026-12-30

- After integrating `main` at `0e06fea`, `node scripts/verify.mjs --all --full`
  passed hook guards, Terraform, lint, types, build, migration lint and the full
  backend suite. Its only failure was club-form test timeouts from the new main.
  After BUG-077 was fixed, `node scripts/verify.mjs --frontend` passed all four
  frontend checks, including all 616 tests and the production build.
- All 300 backend unit tests and 380 PostgreSQL integration tests passed, including
  both DTO contract checks, concurrent collisions, backfill preservation and edits.
- An unrelated working-tree deletion of the Instagram seed CSV initially failed
  its existing seeder test. The tracked file was temporarily restored for checks;
  its deletion is excluded from this feature commit and retained for Arpan afterward.
- The built production frontend passed an HTTP smoke test against a test API:
  numeric URL 308, stored slug 200 with canonical, unknown slug 404.
- Migration guard checks refused a released SQL edit and a Java/SQL version
  collision, and permitted the new V54.

## Wrap-up

Updated STATUS, the completed-task record, mapped docs and rules, and ADR-037.
No queued item matched this request. BUG-077 records the merged club-form
test setup timing out; the setup now pastes the same values through user events
with assertions and timeout unchanged. All 33 focused cases and the full suite pass.
After syncing `main`, the unshared migration and ADR became V54 and ADR-037 to
avoid versions taken by the profile, notification and club work. Public links added
there, including HTML and plain-text notification emails, are covered too.
Four existing BUG-042 links were repaired to point at the resolved-bug record
so the strict link check can pass. No product scope changed; deployment is separate.

## Local migration reconciliation

The local stack had applied the unshared slug migration as V52 before the latest
main took V52/V53. With Arpan approval and a database backup, only that local
history entry was moved to V54, then Flyway applied the upstream V52/V53 once
with out-of-order mode. All 54 migrations validate, and all seven event ids and
slugs are unchanged. No application data was reset and no permanent runtime
setting changed. Final migration behavior is also verified on isolated PostgreSQL.
