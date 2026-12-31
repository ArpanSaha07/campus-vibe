# ADR-038 - Event drafts live in their own table

**Status:** Proposed 2026-12-31
**Date:** 2026-12-31
**Decided in:** Implementing drafts, which Arpan asked for on 2026-12-30;
[spec](../specs/2026-12-31-drafts-and-repeating-events.md)
**Participants:** Arpan · **Approved by:** awaiting Arpan
**Implemented in:** `V60`, `EventDraftService.java:84`

## Context

A club wants to start an event and finish it later. The queue proposed a status
column on `events`, and named its trap: every public read has to leave drafts out,
or one leaks to the home page, search, the planner or an email. A draft is also
allowed to have no date, and `events.date_time` and `end_time` are required.

## Options considered

- **A status column on `events`.** One table and one id from start to end. Every
  read that exists, and every one written later, must remember the filter, and the
  required columns would have to become optional for all events.
- **Their own table, with the form as JSON.** Nothing public reads it, so there is
  nothing to remember. Publishing makes an event through the same path as a new
  one. The cost is a second set of endpoints, and photos copied when it is published.

## Decision

Drafts are rows in `event_drafts`, with the form as it was left in one JSON column.
Publishing creates the event, copies its photos and deletes the draft, in one
transaction. Every endpoint checks that the caller runs the club.

## Consequences

- A draft cannot leak through a forgotten filter.
- A published event cannot go back to being a draft. It can be deleted.
- A field added to the event form is also added to `EventDraftFields`. The contract
  test covers the names, not the omission.
- Archiving an event is still open, and would be a change to `events`.

## Revisit when

Clubs ask to take an event down for a while without losing who is going.
