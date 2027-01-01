---
description: All backend Java — layering, collection exposure, and the traps that have already cost bugs
paths:
  - "backend/src/main/java/**/*.java"
  - "backend/src/test/java/**/*.java"
---

# Backend Java

Kept deliberately short: this loads on every backend Java read.

- **Controller → Service → Repository.** Errors surface through
  `@ControllerAdvice`, never hand-built JSON — interpolating strings into a
  response body is how the 429 shipped broken. (BUG-032)
- **Never hand out a copy of an entity collection.** The pattern is
  `@Getter(AccessLevel.NONE)` plus an unmodifiable view plus an `addX` mutator,
  as in `User.java:59-118`. **Do not accept Copilot Autofix on CodeQL alerts 14
  and 15** (`Club.java:44`, `Event.java:48`): it returns a defensive copy, and
  every write to that copy is then lost. (BUG-044, open)
- **Changed a signature or a record component?** Grep for callers *and* for
  `src/test` before you build. javac stops at the first failing phase, so a
  broken `default-testCompile` hides behind a `default-compile` error and CI
  reports only the first. `./mvnw -B verify -DskipITs` surfaces both. (BUG-036)
- **`JdbcTemplate` inside a JPA transaction cannot see unflushed work.** Flush
  before it runs. (BUG-034)
- **Scrub caller-supplied text through `common/Logs` before logging it.**
  (BUG-033)
- **Bind numbers into SQL as `?` parameters; never format them in with `%f`
  or `formatted`.** Those follow the JVM's FORMAT locale, and this dev
  machine's is `fr_CA`: `0.7` printed as `0,700000`, and Postgres read the
  hybrid score as three select-list columns. It stayed valid SQL, so there was
  no error, just empty search results on some machines and never on a Linux
  runner. `SearchIT.semanticSearchSurvivesACommaDecimalLocale` forces the
  locale. (BUG-001)
- **Never build an S3 key from `getOriginalFilename()`, or from anything else
  the caller wrote — go through `s3/MediaKeys`.** A filename of `../../x` used
  to be a file write anywhere the backend could reach, because the local stand-in
  for S3 joined the key onto a directory. **That stand-in is gone** — MinIO
  replaced it 2026-09-12 (ADR-011), S3Mock replaced MinIO 2026-11-25 (ADR-026),
  and both shrug at the traversal, as real S3 always would. S3Mock stores
  objects on its own filesystem, so the guard matters as much as ever. So the
  guard is ours alone now: `MediaKeys.assertSafeKey`, enforced on every `S3Service` put, get and delete. Do not remove it on the
  grounds that the store no longer needs it — that is precisely why it is here.
  (BUG-039)
- **Every Spring context needs `aws.s3.bucket` set.** `MediaBucket` is a
  singleton with no default and a blank check, so a context that does not supply
  it fails to start. `application-test.yml` covers the profile; `SearchIT` and
  `SearchRateLimitIT` skip that profile and name it inline, as they already do
  for `jwt.secret`. (ADR-012)
- **MockMvc never applies the multipart size caps.** A test asserting an upload
  limit needs a real port — see `MediaUploadLimitIT`. (BUG-039)
- **Assigned and generated ids make `save()` behave differently** — see
  [`backend-clubs.md`](backend-clubs.md) before touching a club write path.
- **`@Profile("dev")` beans never run under test.** `@ActiveProfiles`
  *replaces* the active set rather than adding to it
  (`skills/database-lifecycle/SKILL.md:38-45`).
- **An error handler a non-JSON request can reach must preset
  `application/json`** — use `json(status, apiError)` in
  `DefaultExceptionHandler`. A negotiated `ApiError` under
  `Accept: text/event-stream` (the planner page's stream request) finds no
  writer and leaves as a bodiless 500. `@ResponseStatus` on an exception only
  hides this, without a body. (BUG-059)
- **A streamed response (`SseEmitter`) needs `DispatcherType.ASYNC` permitted**
  — the first rule in `SecurityFilterChainConfig`. The JWT filter does not run
  on the second, async dispatch, so without it the stream is refused mid-reply.
  **MockMvc does not show this**; only a real port does, as `PlannerStreamIT`
  proves by failing when the line is removed. Set an explicit emitter timeout
  too: Tomcat's default async timeout is 30 seconds.
  ([`ai-planner.md`](../../docs/architecture/ai-planner.md))
- **A 403 tells the frontend to delete the login, so a server fault must never
  look like one.** An exception thrown in a filter leaves through Tomcat's
  dispatch to `/error`, which security refused as anonymous until
  `DispatcherType.ERROR` was permitted in `SecurityFilterChainConfig`. MockMvc
  does not show it; `SessionCheckFailureIT` does. (BUG-072)
- **JSON is Jackson 3: `tools.jackson.*`, with annotations still in
  `com.fasterxml.jackson.annotation`.** Jackson 2 is on the classpath too, for
  the Google, JWT and Anthropic libraries, so a wrong import compiles and gets
  a mapper Spring never configured. Two traps:
  **`JacksonException` is unchecked and is not an `IOException`**, so
  `catch (IOException e)` around a parse no longer sees bad JSON (that is how
  `OpenAiLlmClient.readWithDeadline` nearly broke); and `asString()` throws on
  an object or array where `asText()` gave an empty string, so pass a default.
  (ADR-030)
- **`spring.jackson.use-jackson2-defaults: true` is load-bearing.** Jackson 3
  otherwise sorts properties and refuses a missing primitive, which the
  notification and profile forms may send. (ADR-030)
- **Boot 4 auto-configuration is one module per technology.** Add the starter,
  not the bare library: `flyway-core` alone compiles, boots and runs no
  migration. (ADR-030)
- **The planner agent's permissions live in `PlannerToolExecutor`, never in
  the prompt.** The user is the JWT principal; an id must be one of this turn's
  candidates or the student's own; an ended event is refused before the
  unchanged `MyEventService.rsvp`. **Reopen ADR-023 before adding a tool** that
  cannot be undone, costs money or reaches another person, or if the loop needs
  more than `MAX_TOOL_ROUNDS` (4), the provider loses streamed tool calls, or a
  prompt-injected action is seen in production.
  ([ADR-023](../../docs/decisions/ADR-023-planner-acts-through-server-validated-tool-calls.md),
  [`ai-planner.md`](../../docs/architecture/ai-planner.md))
- **A topic is matched through the catalogue, never through keyword search.**
  Postgres stems *tech* to `tech` and *Technology* to `technolog`, so a tag
  label never matches the word a student types; `PlannerIntent` maps words to
  slugs and expands a group to its children. And an any-word tsquery over a
  sentence matches on its filler: run planner text through
  `PlannerIntent.keywordText` first. Change either, then run
  `PlannerRetrievalEvalIT`. (BUG-070)
- **Caffeine evicts a failed async load after `join()` returns, not before.**
  Remove the entry yourself, with `asMap().remove(key, future)`, if the next
  call must not see it. (BUG-073)
- **A short timeout on an outside service also times our own cold start.** Warm
  the client up outside the timed call, as `TurnstileVerifier` does; never retry
  a Turnstile token, which works once. (BUG-074)
- **Only `AuthSessionController` may read the session cookie, and each endpoint
  there checks `Origin` first.** CSRF protection is off because of that; another
  endpoint reading the cookie means turning it on. (ADR-032)
- **A wrong sign-in code returns empty, never throws, inside
  `LoginCodeService.redeem`.** An exception rolls back the failed-attempt count
  and makes guessing unlimited. For the same family of reasons
  `AuthenticationService` is not `@Transactional`. (ADR-031)
- **Never put a code in a mail subject**: `SmtpMailSender` logs subjects. Send
  mail after the commit, not inside the transaction. **Reopen ADR-031** if codes
  arrive late often enough that people complain, or passkeys are wanted.
- **A notification email goes through `EmailDeliveries.claim`, never straight to
  `MailSender`.** The claim is what honours the settings switches and stops a
  second copy, and it must run outside a transaction. A new kind needs a switch
  in Settings as well.
  ([`email-notifications.md`](../../docs/architecture/email-notifications.md))
- **A planner question takes its day or topic from the last one only when it is a
  follow-up.** Inheriting always made *all the events* answer none. Change
  `PlannerIntent` with `PlannerQuestionsIT` running, and add the phrasing to
  `planner-questions.json`. ([BUG-080](../../docs/bugs/fixed_bugs.md#bug-080))
- **Offer the planner model only the tools the message asks for**
  (`PlannerAsks.tools`). A prompt rule did not stop it acting unasked.
  ([BUG-082](../../docs/bugs/fixed_bugs.md#bug-082))
- **The IT suites need Testcontainers:** `node scripts/verify.mjs --full`.
- **A new table that names a person cascades from `users`, or is cleared in
  `AccountClosureService`.** Closing an account deletes everything about them.
  (ADR-035)
