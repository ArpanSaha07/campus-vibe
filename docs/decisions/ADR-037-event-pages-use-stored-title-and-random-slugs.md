# ADR-037 - Event pages use stored title and random slugs

**Status:** Approved 2026-12-30
**Date:** 2026-12-30
**Decided in:** Event URL research and implementation request in this conversation;
[spec](../specs/2026-12-30-event-url-slugs.md)
**Participants:** Arpan · **Approved by:** Arpan
**Implemented in:** [API and caching](../architecture/api-and-caching.md#event-url-slugs---adr-037), 2026-12-30; full automated verification passed, including PostgreSQL.

## Context

Events use generated numeric primary keys (`backend/src/main/java/com/campusvibe/event/Event.java:22`).
The public page reads an event id from its route (`frontend/app/(main)/events/[eventId]/page.tsx:40`),
and invitations expose it (`frontend/app/components/event/InvitePanel.tsx:25`).
Arpan wants descriptive short URLs without a visible event sequence. Event titles
can repeat across clubs and dates, and shared links need to survive edits.

## Options considered

- Title only: shortest readable form, but duplicate names require another rule and
  the first creator claims the simplest name indefinitely.
- Title plus date or club: meaningful extra context, but longer, still potentially
  duplicated, and vulnerable to rescheduling or organizer edits if recomputed.
- Title plus existing id: easy to resolve, but keeps the visible numeric sequence.
- Opaque id only: compact and independent of the title, but uninformative.
- Stored title plus short random code: a consistent readable format that handles
  duplicate titles without exposing creation order; costs one indexed field and
  explicit collision handling.

## Decision

Use `/events/<title-prefix>-<six-random-lowercase-letters-or-digits>` for every
public event page. Normalize and cap the prefix at 40 characters, generate once,
store the complete slug with a uniqueness constraint and resolve it as a whole.
Keep the numeric primary key and existing relations; permanently redirect old
numeric page links to their event's stored slug.

## Consequences

Links describe the event and survive title/date changes. Identically named events
remain distinguishable. Existing events need a backfill, and every public link
producer and event DTO consumer must receive the slug. Random collisions require
database-enforced uniqueness and retries. The prefix can become outdated after a
rename; that is the accepted cost of stable links. Numeric API/media identifiers
remain visible, so this is not a guarantee of hiding platform event volume.

## Revisit when

Organizers need editable vanity URLs, multilingual slugs need a richer policy,
or the product requires numeric identifiers to disappear from APIs and media too.
