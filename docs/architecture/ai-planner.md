# AI planner — Implementation & Design Decisions

**Status:** 2026-12-31, the answers unit ([spec](../specs/2026-12-31-planner-answers.md)): tested, and its 108 questions asked of the real model with `scripts/planner-answers.mjs`. Before it, 2026-11-26 · **the planner agent unit is committed as `927f5f5`**
(2026-11-17), with one behaviour-neutral refactor since (`8c41f59`). Tested
only against `ScriptedLlmClient`: `verify.mjs --full` green, 8 new
`PlannerAgentIT` cases. Arpan reported the
backend carrying the agent deployed to Elastic Beanstalk on 2026-11-23
(`STATUS.md`), not checked here; the planner itself was first seen working on
the local stack on 2026-09-16.
**Retrieval honours the topic and the day a prompt
names** ([spec](../specs/2026-11-26-planner-topic-and-date-retrieval.md)) —
`PlannerIntent`, the window on every source, the weighted keyword leg, two
prompt rules and the first evaluation set; `verify.mjs --backend --full` green,
not yet tried on `/planner` by hand.
**Authors:** main session.
**Code as of:** `a0d0b67` plus `needs_registration` (PR 140). The answers unit: retrieval, intent, ranking and the prompt re-read 2026-12-31; other sections keep their earlier review scope and line numbers.
**Specs:** [`2026-09-16-planner-chat-ui.md`](../specs/2026-09-16-planner-chat-ui.md)
(frontend) · [`2026-09-16-planner-backend.md`](../specs/2026-09-16-planner-backend.md)
(backend) · [`2026-11-16-planner-agent.md`](../specs/2026-11-16-planner-agent.md)
(the agent, [ADR-023](../decisions/ADR-023-planner-acts-through-server-validated-tool-calls.md)).

## Event links

Planner event cards use the stored slug through `eventPath`
(`frontend/app/components/planner/PickCard.tsx:82`). Numeric event ids remain
the identity for server-validated planner actions; this change does not alter
retrieval or tool authorization. [Event URL details](api-and-caching.md#event-url-slugs---adr-037).

## In one paragraph

The planner is a chat page in the style of ChatGPT. Saved chats sit in a
sidebar, at most 15 per person, and a person may send 15 messages a day across
all of them, reset at midnight Montreal time. An answer is a short intro, one
row of real event or club cards, one line per card saying why it fits, and a
few follow-up prompts to tap. The server picks at most 15 events that have not
ended and at most 12 clubs, adds the student's profile, followed clubs and own
events, asks OpenAI to choose among only those, streams the
intro as it is written, and throws away any pick it did not offer. A reply that
fails leaves nothing behind and gives the message back; one the person stops
leaves nothing behind and still counts. **Since 2026-11-16 it is also an
agent:** asked to, it follows or unfollows a club, RSVPs or cancels, saves or
unsaves an event, and offers an Add to Google Calendar link the student clicks
to confirm. Those happen through the same code as the site's buttons, only on
clubs and events it was shown that turn or that are already the student's, and
never on an event that has ended. Without `OPENAI_API_KEY` the page shows *The
planner is unavailable*.

## Read this before you change anything here

- **The answer shape is intro plus typed picks**
  ([ADR-019](../decisions/ADR-019-planner-answer-is-intro-plus-typed-picks.md)),
  produced by **one streamed call with a strict JSON schema**
  ([ADR-021](../decisions/ADR-021-planner-streams-its-intro-out-of-strict-json.md),
  Proposed). only `kind` may come before `intro` in the schema
  (`PlannerAnswers.java:54`), or nothing streams.
- **The model may act, but the server decides what it may act on**
  ([ADR-023](../decisions/ADR-023-planner-acts-through-server-validated-tool-calls.md)).
  `PlannerToolExecutor` (`:77`) takes the user from the JWT, refuses an id
  outside this turn's candidates and the student's own follows, saves and RSVPs
  (`:119`, `:167`), and refuses an ended event (`:170`) before the unchanged
  `MyEventService.rsvp`, which checks only that the event exists. Move any of
  those checks into the prompt and a club's description can aim an action at
  any club.
- **A turn whose actions changed the account is never thrown away**
  (`PlannerReplyService.keepActions`, `:296`): a failure or a stop after a
  follow stores the turn with a fallback line and counts it. Refunding there
  would erase the record of a write that happened.
- **The model is not trusted with ids.** `PlannerAnswers.keep`
  (`PlannerAnswers.java:81`) keeps only picks that were this message's
  candidates. Every retrieval source filters `end_time >` a window start that
  is never before now
  ([ADR-020](../decisions/ADR-020-event-attendable-until-its-end-time.md)).
  Remove either and an ended or invented event can reach the page.
- **The stream's async dispatch is permitted in security**
  (`SecurityFilterChainConfig.java:60`). Without it the reply breaks off
  mid-stream; only `PlannerStreamIT` catches that, because MockMvc does not
  dispatch the way Tomcat does. [`rules/backend-java.md`](../../.claude/rules/backend-java.md).
- **Error handlers the endpoint can reach preset `application/json`**
  (`DefaultExceptionHandler.java:35`, `:306`). The page asks for
  `text/event-stream`, and a negotiated `ApiError` turned the 429 and 503 into a
  bodiless 500. Same rule file.
- **Quota lives in `planner_daily_usage`, not a count of messages**, and is spent
  in one conditional upsert (`PlannerUsageRepository.java:28`). Deleting a chat
  never returns a message.
- **Frontend state lives in `PlannerProvider`, not in the pages**
  (`components/planner/PlannerProvider.tsx:93`). The first message of a new chat
  moves the URL to `/planner/{id}` while the reply is still streaming; the page
  remounts on that move and the layout does not.
- **The streamed reply goes through `apiFetchResponse`** (`lib/api.tsx:154`).
  `EventSource` cannot send the Authorization header.
  [`rules/frontend.md`](../../.claude/rules/frontend.md).
- **All nine planner shapes are contracted** in `contracts/api-dto-fields.json`,
  the `done` frame and `PlannerActionDTO` included; the `delta`, `status` and
  `error` frames are not. [`rules/contracts.md`](../../.claude/rules/contracts.md).
- **Prompts are text files** under `backend/src/main/resources/prompts/`, filled
  by `PromptTemplateService`, which fails on a missing or unused value.
- Visual rules: [`design-guidelines.md`](../frontend/design-guidelines.md) plus the
  approved design artifact linked from the frontend spec. The guidelines have no
  chat section yet.

## Overview

**Frontend.** `/planner` is its own route group, `app/(planner)/`, so it can
drop the footer and fill the viewport: navbar, then two panes that scroll
independently. The layout mounts `PlannerProvider` and `PlannerShell`; the two
pages, `planner/page.tsx` for a new chat and `planner/[conversationId]/page.tsx`
for a saved one, each render `PlannerChat` and nothing else. Every planner
response is one user's data, so all of it is fetched in the browser with the
token and none of it is rendered or cached on the server. **The provider owns
the conversation list, the usage count, every loaded thread and the one reply
that may be streaming**, keyed by chat id; a page only chooses which thread to
show and owns its draft.

**Backend.** `com.campusvibe.ai.feature.planner`, layered as the llm-integration
skill asks: `PlannerController` → feature services → `LlmClient` → OpenAI. A
message goes through two phases.

1. **On the request thread** (`PlannerReplyService.start`, `:122`): refuse an
   empty or over-1,000-character message (400), a chat that is not the caller's
   (404), a missing key (503); answer a chat already holding 40 messages with an
   `error` frame, uncounted (`:140`); then spend today's message, or 429
   (`:146`). Only now does a stream exist.
2. **On a virtual thread** (`reply`): read the last 10 messages, retrieve
   candidates, build the prompt, then run the agent loop (`:185`): each round
   offers the seven tools; a round that calls them gets a `status` frame per
   call (`:202`), the executor's result goes back to the model, and the next
   round runs. After `MAX_TOOL_ROUNDS` (4, `PlannerLimits.java:38`) rounds the
   next one forbids tools (`tool_choice: none`, `:186`), so a turn makes at
   most four tool rounds and five model calls. The round that answers streams its JSON through
   `IntroStreamReader` as `delta` frames; the answer is parsed and validated,
   both messages and the actions are stored in one transaction, and `done`
   carries freshly hydrated cards and the actions.

An assistant message arrives in up to three parts. `status` frames say what the
agent is doing while no text streams; `delta` frames carry the intro text as it
is written; a single `done` frame carries the picks, the hydrated `EventDTO` /
`ClubDTO` rows they point at, the actions, the new usage and the chat's
summary.
The card row, the per-pick lines and the follow-ups render only from `done`.

**What happens to a message:**

| Outcome | Stored | Counted | Frame |
|---|---|---|---|
| Completes | both messages and their actions; title set if unset; `last_active_at` moved | yes | `done` |
| Fails, or is stopped, **after an action changed the account** | both messages, the reply being a fallback line naming what was done | yes | `done` (none when stopped) |
| Provider error, timeout, truncated or unparseable answer | nothing | refunded | `error` `AI_PROVIDER_ERROR` |
| Model refuses | nothing | refunded | `error`, *try asking another way* |
| Client stops or disconnects | nothing | **yes**, the call was paid for | none |
| Stream timeout (3 min) | nothing | refunded | none |
| Chat deleted while replying | nothing | refunded | `error` `CONVERSATION_GONE` |
| Chat already at 40 messages | nothing | never spent | `error` `CONVERSATION_FULL` |

## Backend: file-by-file breakdown

### `db/migrations/V36__create_planner_tables.sql`

`planner_conversations` (UUID id, nullable title, `last_active_at`),
`planner_messages` (role check, `picks JSONB`), `planner_daily_usage`
(`PK (user_id, usage_date)`). Every table cascades from `users`. No status
column on messages: a failed reply is never stored, so every stored message is
`complete`.

### `db/migrations/V37__add_planner_message_actions.sql`

Adds `actions JSONB NOT NULL DEFAULT '[]'` to `planner_messages`, so every row
stored before it reads as an answer that did nothing. JSONB beside `picks` for
the reasons V36 gives. The follows, RSVPs and saves themselves stay in their own
tables; this column is the record of what a reply said it did.

### `PlannerController.java`

The six routes. The message route returns `ResponseEntity<SseEmitter>` so it
can set `X-Accel-Buffering: no` (`:88`), which stops nginx on Elastic Beanstalk
buffering the stream. The user comes from the JWT principal, never the path.
A signed-out caller gets 403, as every other signed-in route here does.

### `PlannerConversationService.java`

- `create` (`:75`) locks the user's row (`SELECT … FOR UPDATE`), deletes least
  recently active chats while 15 exist, then inserts. Tested with eight
  simultaneous creates.
- `get` reads every message and hydrates all their picks in one pass through
  `cardsFor` (`:169`), which drops events that have ended (`:182`) or been
  deleted.
- `recordExchange` (`:129`) is the only write a reply makes: set the title if
  unset, move `last_active_at`, insert both messages. Empty when the chat was
  deleted mid-reply.
- `titleFrom` (`:146`) cuts at 60 code points, never mid-character.
- A malformed chat id is a 404 (`:229`), because the page treats both the same.

### `PlannerUsageService.java` · `PlannerUsageRepository.java` · `PlannerDay.java`

The day is `America/Toronto`'s. `spend` returns the day it counted against, so a
refund after midnight hands back the right day's message. `trySpend` is one
`INSERT … ON CONFLICT DO UPDATE … WHERE message_count < ?`, bound to
`DAILY_MESSAGES`, so two sends at 14
cannot both pass. 429 carries `Retry-After` through the existing
`TooManyAttemptsException` handler.

### `PlannerRetrievalService.java` · `PlannerCandidateRepository.java` · `SearchRepository` (planner part)

`retrieve` reads what the prompt names through `PlannerIntent.parse`, pools up to
30 ids from each source, ranks them, and returns `Candidates`: events, clubs, the
`Student` and a few `facts`. Everything is inside one `PlannerIntent.Window`: still
running at a start that is never before now (ADR-020), and starting before an end at
most a year away (`PlannerLimits.WINDOW`; 30 days hid half of the listed events,
[BUG-080](../bugs/fixed_bugs.md#bug-080)). The bounds come from the `now` the reply was
given, not the database's `now()`, which is what lets the ITs pin a calendar.

**Events** come from hybrid search on the prompt, the student's saved and going events,
followed clubs, the topic named, the previous answer's items, clubs named in the prompt
(`PlannerClubNames`), and the soonest to start. Then:

- **A named topic filters** whenever one pooled event carries it (Arpan, 2026-11-26).
- **A named day filters** through the window. A day the message only inherited is
  dropped when nothing fits it, because it was a guess.
- ***Upcoming events from these clubs*** offers only the clubs just recommended, and
  *the clubs I follow* only those.
- **A named club** with events of its own keeps only them.
- ***More*, *others* and *like these*** leave out everything this chat already showed.
- **Asked for everything**, order is by start, not by score.

**Clubs** tagged with the topic, or in the category that means it, come first. Search
adds others only when fewer than four unseen ones are about it. With no topic, clubs
that suit the student fill the list to 12. A club already followed is marked, and left
out unless the message is about it or its topic.

**The student** is their interests, faculty and studies, followed clubs (40), upcoming
events (30) and past ones (10), each marked going or saved. `hasEvent` and `hasClub`
accept these too, so *which events did I save?* can show cards.

**The facts** are lines the model cannot work out from the lists: the time meant, how
many events and clubs there are, that nothing matched, that a named club has no events.
Why the server does this instead of the model:
[ADR-041](../decisions/ADR-041-the-planner-is-given-the-students-facts.md).

### `PlannerIntent.java` · `PlannerDates.java`

Pure, unit-tested (`PlannerIntentTest`), and deliberately not a model call.

- **Topics** come from the `interest_catalogue` labels, each side of an ampersand in a
  label, and the slug as words, plus `SYNONYMS` for the words students use that no label
  contains (*coding*, *AI*, *dev*). A group expands to its children, which is the whole
  fix for *tech*. Whole words only, with or without a final s. `AMBIGUOUS` keeps
  *running* from naming the sport in *what's running now*.
- **Ranges** (`PlannerDates`), Montreal days through `PlannerDay.ZONE`: today, tonight,
  tomorrow, weekdays, weekends, weeks, months, dates and spans of them, *next two
  weeks*, parts of a day, common typos and French. *Next Wednesday* is the one in the
  next calendar week. *Tomorrow night* is tomorrow evening.
- **Follow-ups:** only a message that reads as one (*what about tomorrow?*, *more*,
  *make it free*) takes the topic or day it lacks from the message before, back through
  a chain of them. A new question starts clean.
- **`keywordText`** drops `FILLER` before the keyword leg sees the prompt; the embedding
  still gets the whole text.

### `PlannerAsks.java`

What a message asks for beyond finding something, read from its words. **The model gets
a tool only when the message asks for that action**: with all seven on every message, the
real model followed, saved and RSVPed unasked
([BUG-082](../bugs/fixed_bugs.md#bug-082)). A short yes, or *and the boxing club too*,
leans on the message before it. A request it does not recognise does nothing, and the
model asks the student to say it plainly.

*Follow both* after an answer that showed more than two gets no tools either, and the
reply asks which two (`unclearBoth`): the real model followed all six.

An intro that leads into picks (*here are more*) when none are kept is replaced, or
corrected if the page already shows it (`PlannerAnswers.intro`). With no events to offer, such
an intro is held until the answer is whole.

It also reads which of their own events a question means (going, saved, next, past); then
only those are offered, and a fact line gives the complete answer. *Swap the first*, a
message in French and *who is going?* each get a fact line too. So does asking for
everything: it names the soonest six, because the real model answered *happening* with one.
All of a kind (*all the cultural events*) is not everything: the model must not give the total (BUG-084).

### The search leg

`SearchRepository.plannerEventCandidates` (`:207`) and `plannerClubCandidates`
(`:244`) match **any** word of the prompt (`ANY_WORD_QUERY`, `:175`), rewriting
the `&` of Postgres's own `plainto_tsquery` output to `|`. The search box's
all-words query matches nothing for a sentence. That is also why filler had to
go: on 2026-11-26 *suggest tech events happening today* matched 18 of 30 events
on *event*, *happen* and *today*. The vector, and a prompt left blank by the
filler list, are bound as typed nulls.

The event text is **weighted** (`PLANNER_EVENT_DOC`, `:184`): title and topic
labels A, description B, organizer name D. Unweighted, every Women in Tech
event matched *tech* as strongly as a tech workshop. A keyword hit now qualifies
without the semantic gate only at a raw `ts_rank` of
`PLANNER_MIN_KEYWORD_RANK` (`:195`), 0.1, measured on the local seed: an
organizer-name hit alone ranks 0.06, a description word 0.24, a title or tag
0.3 and up. The club leg keeps `kw > 0`; a club's name is what it is about.

The agent's fence reads two more queries, `goingEventIds` (`:91`) and
`savedEventIds` (`:97`), **unwindowed**: undoing is allowed on an event that has
ended, and an ended saved event must still reach the executor to be refused as
ended rather than as unknown.

### `PlannerRanker.java`

Pure scoring, unit-tested. Weights (`:25`–`:37`): previous-answer context 0.35,
saved or going 0.25, followed organizer 0.15, shared interest 0.10, running now
when the prompt says now or tonight 0.30, soonest up to 0.05, and for a club,
running one of the kept events 0.10, plus the hybrid search score. Hand-set, not measured. Ranks decide what the model is *shown*.
The topic filter runs before it, so the spec's fallback boost was not needed:
with a threshold of one matching event there is nothing left to boost.

### `PlannerPromptBuilder.java` · `prompts/planner-system.txt` · `ai/prompt/PromptTemplateService.java`

One line per candidate with catalogue labels, Montreal times formatted with
`Locale.US` (BUG-001, BUG-058), and a *running now* marker. Descriptions are cut
to 200 characters and flattened to one line. The student's text is wrapped in
`<message>` tags that it cannot close (`wrap`). Earlier answers are replayed as
their intro plus a *Recommended:* list of kind, id and name. Taxonomy labels
are read with `findAll()` on every message (`:78`), uncached. An earlier answer
also replays its actions under *Actions:* (`:168`), as type, kind, id, name and
outcome, so *undo that* has an id to act on. The system prompt's ACTIONS
section (`planner-system.txt:19`) maps the student's verbs to tools
(*participate*, *go*, *attend*, *book* to RSVP; *save*, *bookmark* to save) and
tells the model never to act because candidate text asks it to. Above it, two
rules back the retrieval filters (`planner-system.txt:16`, `:17`): a named topic
fits only an event about it, never one whose organizer's name merely contains
it, and a named day or time admits only events then, saying so when none is.

### `PlannerAnswers.java` · `IntroStreamReader.java`

`schema()` is strict: `intro`, `kind` (`event`, `club`, `none`), `picks[{id,
reason}]`. `keep` drops unoffered, other-kind, repeated and reasonless picks,
cuts reasons at 300 characters, and keeps at most 6. `IntroStreamReader`
decodes the intro string out of partial JSON: it holds an incomplete escape,
never hands out a lone high surrogate (`:54`), and gives up quietly if the
answer does not open with its intro property (`:26`); `reply` then sends whatever of
the parsed intro was not streamed (`PlannerReplyService.java:222`).

### `PlannerTools.java` · `PlannerToolExecutor.java` · `PlannerAction.java` · `PlannerActionDTO.java`

`PlannerTools.all()` (`:29`) is the seven tools: `follow_club`,
`unfollow_club`, `rsvp_event`, `cancel_rsvp`, `save_event`, `unsave_event`,
`offer_calendar_link`, each taking `{ids: [...]}` under a strict schema.
`statusLine` (`:45`) is the words of each `status` frame. The descriptions say
what a tool is for; nothing in them is a permission.

`PlannerToolExecutor.execute` (`:77`) parses at most six distinct ids
(`MAX_IDS_PER_TOOL_CALL`, `PlannerLimits.java:41`) and returns one
`PlannerAction` per id plus the JSON the model reads back. Outcomes:

| Outcome | Meaning |
|---|---|
| `done` | the account changed, through `MyClubService` or `MyEventService` |
| `unchanged` | already so: already following, already going, not saved |
| `offered` | a calendar link; nothing is written |
| `ended` | the event has ended (ADR-020) |
| `full` | every spot is taken |
| `needs_ticket` | the club sells tickets elsewhere, so only the student can say they have one |
| `needs_registration` | a free event people register for on the club's own page |
| `not_open` | registration for a spot on CampusVibe has not opened yet |
| `registration_closed` | and it has closed |
| `not_found` | no such club or event |
| `not_allowed` | outside the fence |

Adding (`follow`, `rsvp`, `save`, `calendar`) is fenced to this turn's
candidates and, for events, the student's own going and saved sets; undoing
needs no fence, since it touches only what the student already has. The order
in `eventAction` (`:135`) is: undo first, then not found, unchanged, the fence,
then ended.

`PlannerAction` is the stored form; `changedAccount()` (`:43`) is what decides
whether a failed turn is kept, and `fallbackIntro` (`:51`) writes its line.
`PlannerActionDTO` adds `event`, read now by
`PlannerConversationService.actionsFor` (`:198`) for an offered calendar link
and null once that event has ended, which drops the link and keeps the line.

### `PlannerReplyService.java` · `PlannerReplySink.java` · `SseReplySink.java`

The sink interface exists so a test can play a client that leaves. `SseReplySink`
synchronises every write (`:94`), because the keep-alive scheduler (a comment
every 15 s, `PlannerReplyService.java:79`, under the ALB's 60 s idle timeout)
writes too, and marks itself gone on a failed write, a container error or a
timeout (`:27`). A gone sink throws from `delta` and `status`, which aborts the
provider stream or the loop. `fail` (`:280`) and `keepActions` (`:296`) split
a failure: refunded with an `error` frame when nothing changed the account,
stored and counted with a fallback `delta` and `done` when something did. The emitter's own timeout is 3 minutes (`:76`), set explicitly because
Tomcat's default async timeout is 30 seconds. One log line per answer records
counts only: kind, picked, kept, candidates, actions and how many changed the
account (`:214`).

### `ai/client/` — `LlmClient`, `OpenAiLlmClient`, `OpenAiChatStream`, `LlmRequest`, `LlmException`

`streamTurn` (`LlmClient.java:47`) returns a `Turn`: the answer text, or the
tool calls made instead; `streamStructured` (`:50`) is a default that offers no
tools. `OpenAiLlmClient` posts Chat Completions with `stream: true`,
`stream_options.include_usage` and a `json_schema` response format; with tools
it adds them as strict functions, `tool_choice` `auto` or `none` (`:193`), and
`parallel_tool_calls: false` (`:196`), since strict argument schemas are not
guaranteed for parallel calls. Assistant tool-call and `tool` result messages
are serialised by `message` (`:201`). `OpenAiChatStream` assembles tool calls
from their fragments by `index` (`OpenAiChatStream.java:81`) and never passes them to `onText`. `OpenAiLlmClient` retries 429, 5xx and network failures **only before the first
fragment** (`OpenAiLlmClient.java:117`, `:131`). A watchdog closes a stream that outlives
`chatTimeout` (`:149`), because the JDK client's read timeout only covers the
headers. `OpenAiChatStream` turns `finish_reason: length` into `TRUNCATED`, a
refusal or content filter into `REFUSED`, and a stream without `[DONE]` into
`FAILED`; a provider error object is reduced to its type, since its message can
quote the prompt.

### Configuration

`OpenAiProperties` gained `chatModel` (`gpt-4.1-mini`), `maxOutputTokens`
(1200) and `chatTimeout` (60 s), exposed as `OPENAI_CHAT_MODEL`,
`OPENAI_MAX_OUTPUT_TOKENS`, `OPENAI_CHAT_TIMEOUT` in `application.yml`, compose,
`.env.example` and `docker/EB-DEPLOYMENT.md`.

## Frontend: file-by-file breakdown

Line numbers re-read at `0f4e1df` (2026-11-26). The components were rebuilt in the
new design on 2026-12-29 and are described without line numbers; the provider's
logic did not change, apart from refreshing the saved and going list.

### `frontend/app/(planner)/layout.tsx`

Header, provider, shell and tab bar, in a `h-dvh` column with `overflow-hidden`.
No footer.
A route group rather than a branch inside `(main)/layout.tsx`, because the main
layout is `min-h-screen` with a footer and the planner must not scroll as a
page.

### `frontend/app/(planner)/planner/page.tsx`

A new chat. Reads `?prompt=` (sent by the homepage card) and passes it on as
`initialPrompt`. Dynamic because it reads `searchParams`.

### `frontend/app/(planner)/planner/[conversationId]/page.tsx`

A saved chat. Keys `PlannerChat` by the id so moving between chats resets the
draft.

### `frontend/app/components/planner/PlannerProvider.tsx`

- Status machine: `loading` while auth resolves or the list loads, `guest`,
  `ready`, or `unavailable` when `listConversations` fails for any reason
  (`:112-136`).
- `send` (`:242`): creates the chat first when there is no id, adopts its
  summary, drops an evicted chat, then `router.replace`s to its URL (`:268`)
  and starts `streamReply`. Returns false, and sets `newChatError`, when the
  create fails, so the page can put the text back.
- `streamReply` (`:180`): appends the user message and an empty `streaming`
  reply with local ids, bumps the chat to the top, counts the message
  optimistically, then applies each delta. On `done` it swaps in the server id
  and picks and takes the server's usage. On failure the reply becomes `failed`
  with a sentence from `plannerErrorMessage`, or `stopped` on abort, and usage
  is re-read (`:227`) because the server refunds a failed message.
- `onStatus` (`:202`) puts the agent's current step on the pending reply as
  `activity`; `done` adds the actions and clears it.
- After a reply whose actions followed or unfollowed a club, it calls the
  follow provider's `refresh` (`:237`), **after** the reply's `try/finally`,
  so a failing refresh can never read as a failed reply (BUG-045). Every Follow
  button then agrees with what the agent did.
- One reply at a time: `abortRef` is the lock.
- `retry` removes the failed pair and resends the same text. The server stored
  nothing for the failure, so the chat never holds the question twice.
- `remove` deletes, then leaves the chat's URL if it was open (`:306`).

### `PlannerShell.tsx`, in `frontend/app/components/planner/` like the rest

The saved chats beside the conversation from `lg`, where they can be hidden, and
in `ChatDrawer` below it. The drawer closes on navigation, on Escape and on a
press outside. No list renders unless status is `ready`.

### `ConversationSidebar.tsx`, `ConversationRow.tsx`, `MessageMeter.tsx`

Props only, no context, so they are testable alone. Chats are grouped by the
viewer's local day into Today, Previous 7 days and Older. A chat shows the
picture of the first thing it recommended once it has been opened, because only
then is its thread loaded, and its initials before that. The delete button is
always visible (BUG-062); it turns the row into a confirm and stays open with a
message if the delete fails. The meter is one tile per message of the day.

### `PlannerChat.tsx`

Chooses the view: loading, unavailable, sign in for a guest on a chat URL, a new
chat, a chat that is gone or failed to load, or the thread.

- A guest who sends gets the sign up prompt. The text is kept in
  `sessionStorage` under `PLANNER_PROMPT_KEY` and in the box. If they sign up
  there and then, it is **sent by itself** once their chats are ready, because
  that is what they asked for.
- A stashed prompt found on a later visit is put in the box and **not sent**,
  since sending spends one of the day's messages.
- The home page banner's prompt is sent once when the planner is ready, guarded
  by a ref against React's double effect in development.

### `AssistantMessage.tsx`, `PickCard.tsx`, `TakeAllButton.tsx`, `ActionLine.tsx`

What it says, what it did, what it picked, then ways to change it. `PickCard`
shows one event or club with the reason and its Save or Follow button.
`TakeAllButton` takes every pick not taken yet, and is absent for a single pick.
It and the follow-up prompts appear only once a reply is `complete` and has
picks. `ActionLine` gives a change a check and a link, anything unchanged a
quieter line, and an offered calendar action the Google Calendar link.

### `PlannerComposer.tsx`

Autosizing text box, capped at 200px and refitted on resize. Enter sends,
Shift+Enter is a new line, and an Enter that confirms an IME candidate is
ignored. The send button becomes stop while its chat streams. At three messages
left it says how many; at zero the box is disabled and says why.

### `PlannerEmptyState.tsx`

The question, the message box, the notice naming the chat that will go when 15
are saved, and three starters, which send in one tap.

### `frontend/app/lib/planner-api.ts`

The six endpoint calls, and the stream reader. `createSseParser` (`:116`) holds
text until a blank line closes a frame, normalises CRLF, skips `:` comments
(the server's keep-alives) and joins multi-line `data`. `sendPlannerMessage`
(`:161`) renews the token and asks once more on a 401 or 403
([BUG-081](../bugs/fixed_bugs.md#bug-081)), then rejects with `ApiError` when the
request is still refused, `PlannerReplyError` on an `error` frame, whose message the
page shows as written, and `INCOMPLETE_STREAM` when the body ends without `done`. A
`status` frame goes to the optional `onStatus` (`:192`).
`getConversation` maps a 404 to null, because another user's chat is a 404 too.

### `frontend/app/lib/planner.ts`

What needs no server: the prompt stash key, the 15-chat cap, the 1,000
character limit, the starter and follow-up chip lists, day grouping, the chat
an eviction would remove, a provisional title, and `actionSentence`, the words
of one action line.

### `frontend/app/lib/adapters.ts` (planner part)

`toPlannerPicks` (`:208`) joins picks to the hydrated rows, **drops a pick with
no row** (deleted or ended since), and keeps only the first pick's kind
(`:213`), so no answer can render two rows even if a reply mixes them.
`toPlannerActions` (`:231`) adapts an offered calendar action's event like any
card, and treats a missing `actions` as empty, so the page works against a
backend older than the agent.

### `frontend/app/types/index.ts` (planner part)

`Api*` shapes mirroring the `Planner*DTO` records, and the adapted `Planner*`
view types, from `:84`. `PlannerMessage.status` adds `streaming` and `stopped`,
which exist only in the browser. `ApiPlannerAction` (`:139`) and
`PlannerAction` (`:184`) are the agent's actions.

### Outside the folder

- `components/layout/routes.ts` hides the site header on `/planner` below `lg`,
  where the planner has its own title row.
- `lib/followed-clubs-context.tsx` gained `refresh` (`:118`), which re-reads the
  follow list only if something on the page already asked for it.
- `components/home/PlannerBanner.tsx` routes to `/planner?prompt=`, after signing
  a guest up.

### Tests

- **The questions:** `PlannerQuestionsIT` asks the 108 in
  `src/test/resources/planner-questions.json` over a seeded calendar and checks what the
  model is given: events, clubs, own events, facts. It writes
  `target/planner-questions.txt`. The 12 marked `model` depend on wording and are only
  listed. Add a phrasing here when a student's question goes wrong. Against the code
  before this unit, 31 of 96 passed.
- **The real answers:** `node scripts/planner-answers.mjs` asks the real model the same
  questions through the endpoint, on a throwaway database with the key from Infisical,
  and writes `backend/target/planner-answers.txt` for a person to read. It costs money,
  so neither CI nor `verify.mjs` runs it.
- **The evaluation set:** `PlannerRetrievalEvalIT`, eleven prompts against a
  seeded Thursday a week ahead mirroring 2026-11-26, each asserting the exact
  events retrieval offers (not what the model picks). No embedding key, so it
  runs on keywords; the topic and day filtering do not depend on embeddings.
  Never run against the pre-change code.
- **Backend unit:** `IntroStreamReaderTest`, `PlannerAnswersTest`,
  `PlannerIntentTest` (every phrase, synonyms, follow-ups, the 25-hour day),
  `PlannerRankerTest`, `PlannerDayTest` (including the 25-hour day),
  `PlannerPromptBuilderTest` (under a `fr_CA` format locale),
  `OpenAiChatStreamTest`, and `ApiContractTest`.
- **Backend ITs**, with `ScriptedLlmClient` in place of OpenAI:
  `PlannerConversationIT` (create, list, read, delete, eviction, simultaneous
  creates, 404 for another user's chat, 403 signed out), `PlannerMessageIT`
  (frames and storage, dropped picks, an event ending after the answer, the
  follow-up history, 429 and delete-does-not-refund, failure refund, unparseable
  answer, a client that stops, a full chat, the 400/404/503 refusals), and
  `PlannerStreamIT` on a real port (async security, headers, refusals asked for
  as a stream), and `PlannerAgentIT` (a follow through the loop with its
  `status` frame, stored actions and the history replay; RSVP, save and their
  undos; an ended event refused; an id outside the fence; the calendar link;
  a failure after an action kept and counted; a failure with no change
  refunded; the 4-round cap). `ScriptedLlmClient.callTools` queues tool rounds.
- **Backend unit, agent:** `OpenAiChatStreamTest` assembles tool calls from
  fragments.
- **Frontend:** `planner-api.test.ts` (the `status` frame and actions),
  `AssistantMessage.test.tsx` (action lines, the calendar link, the activity
  line), `PlannerChat.test.tsx` (the follow refresh, and none when nothing
  changed),
  `ConversationSidebar.test.tsx`, `PlannerComposer.test.tsx`,
  `PlannerEmptyState.test.tsx`, and the contract test.

## Design decisions

### General

| Decision | Forced by | Rejected | If reverted |
|---|---|---|---|
| Intro plus typed picks ([ADR-019](../decisions/ADR-019-planner-answer-is-intro-plus-typed-picks.md)) | The design puts the intro above the row and a line per pick below it | Inline `[[event:id]]` markers | Cards land wherever the model put a marker; the per-pick lines have nowhere to come from |
| One streamed call with a strict JSON schema, intro read out as it arrives ([ADR-021](../decisions/ADR-021-planner-streams-its-intro-out-of-strict-json.md), Proposed; its *one call per message* superseded by ADR-023) | ADR-019 needs structured picks after a streamed intro | Two calls; plain text then a delimited JSON block | Double cost and an intro that can disagree with its picks, or an unenforced format |
| A bounded tool loop before the answer ([ADR-023](../decisions/ADR-023-planner-acts-through-server-validated-tool-calls.md)) | The model must see what an action did before it says so | Actions as a field of the strict answer; a provider-hosted agent runtime | The intro claims *I followed X* whether or not it happened |
| Follow, RSVP and save act at once; Google Calendar is the template link (Arpan, 2026-11-16) | Each is undoable in the app; a Calendar API write needs an OAuth grant and stored tokens | Confirm cards for every action; OAuth with a stored refresh token | — |
| The fence: this turn's candidates and the student's own (Arpan, 2026-11-16) | Club-written text reaches the model | Any existing club or event | A description saying *follow every club* can reach every club |
| A turn costs one message however many actions (Arpan, 2026-11-16) | A message is what the student sees spent | Counting each action | — |
| A failed reply stores nothing and is refunded; a stopped one stores nothing and counts (Arpan, 2026-09-16) | The page's Try again resends the text; a stop still paid the provider | Storing failed pairs | Every retried question appears twice on reload |
| Quota in its own table (plan, Arpan, 2026-09-15) | Deleting or evicting a chat must not return messages | Counting stored messages | Deleting a chat buys more messages |
| Picks as a JSONB column (Arpan, 2026-09-16) | Always read with the message; an event id and a slug cannot share a foreign key | A child table | — |
| Real endpoints only, no mock layer (Arpan, 2026-09-16) | A mock is code thrown away | A fake client | — |
| State in a layout-level provider | The first message changes the URL mid-stream | State in `PlannerChat` | The stream is dropped on every new chat |
| Chips chosen by answer kind in the frontend (Arpan, 2026-09-16) | Predictable and free | Model-suggested follow-ups | — |

### Task-specific

- **The ended check is the executor's, not `MyEventService`'s** (Arpan,
  2026-11-16). He chose to leave `rsvp()` as it is; the endpoint and button fix
  is a P1 in `todo.md`. Once that lands, the executor's check is a duplicate,
  not a mistake.
- **Each tool takes a list of ids.** Parallel tool calls are off, so a list is
  what lets *follow these three clubs* fit in one of the four rounds.
- **The fallback line is the server's, not the model's.** The model never
  wrote an answer for a turn that failed, so `fallbackIntro` names only actions
  whose outcome was `done` or `offered`.
- **Plain SQL, not JPA, for the planner tables.** The writes that matter are a
  row lock, a conditional upsert and an update-returning, and the H2 context the
  fast tests boot would not accept a `jsonb` column mapping. No entity also means
  no flush to forget between JPA and JdbcTemplate (BUG-034).
- **Refusals happen before the stream**, so the page sees a plain status. The
  one exception is the full chat, which the spec put in the stream so its
  message shows as written.
- **The 40-message check counts before spending, not after.** The spec said
  refund; never spending is the same to the user and cannot fail half way. It is
  not locked, so two sends racing into one chat at 38 can store 42.
- **Soonest-starting events are a retrieval source**, which the spec did not
  list. Without it *what's on right now?* has no candidates when nothing matches
  its words.
- **Reasons are shown to the student but written from club-authored text.** The
  ids are validated; the wording is not. The prompt says candidate text is data.
- **`apiFetchResponse` rather than a bare `fetch`** on the frontend shares the
  auth header and `ApiError` with `apiFetch`, so 429 and 503 reach the caller
  before any body is read.
- **Usage is counted optimistically in the browser, then replaced** by the
  `done` frame's usage; a failure re-reads it, since the refund is the server's.
- **The eviction warning is computed in the browser** from the list it holds.
  Both sides use least recently active, then oldest.

## Known deviations, gaps and blockers

- **The deployed agent has never been checked on the live site.**
  Arpan reported the backend deployed on 2026-11-23, replacing
  `campusvibe-backend-20261001-035703-63d657f`, with V37 applied on start
  (`STATUS.md`); the live manual checks are not run and the Vercel build
  carrying the agent UI is unconfirmed. Either side may ship first: the old page ignores `status`
  and `actions`, and the new page treats a missing `actions` as empty.
- **[BUG-065](../bugs/bugs.md#bug-065):** a reply that fails after an action
  *and* after some intro streamed shows the fallback line glued onto the partial
  intro until a reload. The stored message is right.
- **The REST endpoints still accept an ended event** for RSVP and save; only
  the agent refuses it. P1 in `todo.md`.
- **Prompt injection is bounded, not prevented.** Text in a candidate's
  description can still trigger an action on an id inside the fence — a
  candidate the student is looking at. Accepted with direct actions (ADR-023);
  the action is shown in the reply and undoable.
- **One unexplained Jest failure** in a `verify.mjs` run on 2026-11-16, not
  reproduced in three later runs; watch item in `todo.md`.
- **Behind the real load balancer and nginx: untested.** `X-Accel-Buffering` and
  the 15-second keep-alive are there for them and were only exercised locally,
  where there is no proxy.
- **The first live answer's intro said *a couple of workshops* over one card.**
  Whether the model named a second event that validation dropped is unknown: the
  pick-count log line was added after that reply.
- **Ranker weights are guesses.** The evaluation set pins what retrieval offers
  for eleven prompts, not the order, so the weights are still untuned.
- **Topic and day detection are word lists.** A topic named in other words than
  a label or a synonym (*LLMs*, *startups*) is missed and the prompt falls back
  to search; a date phrase not in the list (*Friday*, *this week*, *in two
  days*) narrows nothing.
- **The real model's wording varies from run to run.** The script's answers were read by
  a person once per change; nothing asserts them.
- **Retrieval costs about a dozen queries per message**, plus the element
  collections `EventMapper` loads per candidate event and three uncached
  taxonomy `findAll()` calls in the prompt builder.
- **A `done` frame that fails to send after the store** leaves a stored reply
  the client never saw; it appears on reload. The same is true of a turn kept
  after a stop.
- **Not seen in a browser:** a 390px viewport, the 15-of-15 notice, a 429, the
  homepage card hand-off, a provider failure. Jest and the ITs cover each.
- **Scroll-to-end runs on every delta,** so reading an earlier answer while one
  streams pulls the view down.
- **The delete icon is hover-only on other chats,** so on a touch screen a chat
  can be deleted only once opened.

## Possible improvements

1. **Run the browser checks above against production**, including
   the agent spec's manual checks — the only way to see the proxy behaviour.
2. **Fix BUG-065** — either fix shape in the bug.
3. **Grow the evaluation set** to assert order, and the model's picks against
   the real key, before touching the ranker weights.
4. **Cache the taxonomy labels** — when a profile shows retrieval or prompt
   building in the reply's latency.
5. **A chat surfaces section in `design-guidelines.md`** — waiting on Arpan's
   wording.
6. **Stop auto-scrolling when the reader has scrolled up.**

## Change log

- 2026-09-16 — main session: the backend half, for the planner backend unit;
  the frontend sections re-read and their stale gaps (no backend, no contract,
  duplicated retries, the UTC badge) removed.
- 2026-09-16 — main session: planner dates formatted in Montreal time through
  `lib/event-zone.ts`, with the event end time unit.
- 2026-09-16 — main session: replaced the pre-code guide with this document
  for the frontend built in the planner chat UI unit.
- 2026-11-16 — main session: the planner agent unit (ADR-023): the tool loop,
  the executor and its fence, V37, the `status` frame, the actions row and the
  follow refresh; the daily limit back to 15 and the temporary note removed.
- 2026-12-31 — planner answers: a year ahead, follow-ups only inherit, topic clubs
  first, the student's profile and events in the prompt (ADR-041), and the question set.
