# ADR-040 - Place suggestions go through our backend

**Status:** Proposed 2026-12-31
**Date:** 2026-12-31
**Decided in:** [The event location spec](../specs/2026-09-17-event-location-autocomplete.md), whose choices Arpan made on 2026-09-17 and asked to have built on 2026-12-31
**Participants:** Arpan · **Approved by:** awaiting Arpan
**Implemented in:** `V62`, `places/PlaceSuggestionService.java`, `event-form/PlaceField.tsx`

## Context

Clubs typed the place of an event by hand, so spelling varied and a map link could
only guess. Google can suggest places, for a price per request.

## Options considered

- **Google's own script or element in the browser.** Less code. The key is public,
  the content security policy has to open, and the list is not in our design.
- **Our backend asks Google.** The key stays on the server, and only people who run
  the club can spend money.
- **Fetching the full place after a pick.** Gives a complete address, for a second
  paid call. Not needed for a link.

## Decision

`GET /api/v1/places/suggestions` asks Places Autocomplete (New), preferring but not
limited to 30 km around McGill. A pick fills the place and the street address and
stores Google's place id; the club can change both texts. The event page links to
Google Maps when there is a place id or an address, never from a name alone.

## Consequences

- Without `GOOGLE_PLACES_API_KEY`, or when Google fails, Place is a plain field.
- The daily quota in Google Cloud is the only cap on spending. A limit of our own is
  queued in `TODO/todo.md`.
- Google's terms exempt only the place id from their storage limits. The name and
  address are saved as the club's own text, which Arpan accepted on 2026-09-17.

## Revisit when

The free 10,000 requests a month run out, or a page needs a map or distances.
