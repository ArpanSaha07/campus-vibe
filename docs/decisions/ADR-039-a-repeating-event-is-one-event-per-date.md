# ADR-039 - A repeating event is one event per date

**Status:** Proposed 2026-12-31
**Date:** 2026-12-31
**Decided in:** Implementing repeating events, which Arpan asked for on 2026-12-30;
[spec](../specs/2026-12-31-drafts-and-repeating-events.md)
**Participants:** Arpan · **Approved by:** awaiting Arpan
**Implemented in:** `V61`, `EventService.java:106`

## Context

A weekly meeting was typed in by hand every week. Students go to one evening of it,
not to all of them, and the club wants to know how many come to each.

## Options considered

- **One event with a rule, its dates worked out when read.** Nothing is stored
  twice. Going, saved, reminders, search, calendar links and page addresses all name
  an event and would each need a date as well, and a moved date needs exceptions.
- **One event per date, tied together by a series id.** Everything that works for
  an event works for each date. The dates have to end, and lists must not show the
  same weekly event ten times.

## Decision

Publishing makes one event per date, up to a year ahead, with the same `series_id`.
An edit or a delete reaches one date, or that date and the later ones. Lists that
suggest events show only the next date (`SearchRepository.java:92`); the Events page,
which goes by day, shows every date.

## Consequences

- Each date has its own people, address and reminder.
- The series does not renew itself. After a year the club puts it up again.
- An event that is up can get more dates, but not another pattern (V64,
  [spec](../specs/2027-01-01-custom-dates-for-events.md)).
- The dates share photo objects, so an object goes only when no date shows it.

## Revisit when

Clubs run events that repeat for longer than a year.
