# ADR-041 - The planner is given the student's facts, and does not look them up

**Status:** Proposed 2026-12-31
**Date:** 2026-12-31
**Decided in:** [The planner answers spec](../specs/2026-12-31-planner-answers.md)
**Participants:** Arpan · **Approved by:** awaiting Arpan
**Implemented in:** `PlannerRetrievalService.java`, `PlannerPromptBuilder.java`, `prompts/planner-system.txt`

## Context

The planner has to answer about the student's own events, clubs and profile, and
about every event on the platform. The model knows only what a message carries.

## Options considered

- **Tools the model calls to read**, such as a search and a list of my events. Copes
  with wording nobody foresaw. Each call is another round trip before the first word,
  the model may not call it, and nothing is testable without the real model.
- **The server works out what is asked and sends the facts with every message.**
  One call, and a test can check what was sent. The server has to understand the
  question, so new phrasings are added by hand.

## Decision

The server sends the facts. Every message carries the student's interests, faculty,
studies, followed clubs and own events, up to 15 events and 12 clubs, and a few lines
the server worked out: the time meant, how many events there are, and a named club
with none. The tools of [ADR-023](ADR-023-planner-acts-through-server-validated-tool-calls.md)
stay for actions only.

## Consequences

- `PlannerQuestionsIT` checks 95 questions in seconds, with no key.
- Prompts are longer, so each message costs somewhat more. Not measured.
- Faculty and field of study reach OpenAI, as interests already did.
- A phrasing the server misreads still gets the soonest events and the best clubs.

## Revisit when

There are too many events for 15 candidates to answer well, or students often ask in
ways `PlannerIntent` misreads.
