# ADR-042 - The Instagram import never makes a club, and drafts what it is not sure of

**Status:** Proposed 2026-12-31
**Date:** 2026-12-31
**Decided in:** Arpan's request of 2026-12-31; [spec](../specs/2026-12-31-instagram-review-drafts.md)
**Participants:** Arpan · **Approved by:** awaiting Arpan
**Implemented in:** `V63`, `InstagramClubMatcher.java`, `InstagramPublishService.java`
**Extends:** [ADR-038](ADR-038-event-drafts-live-in-their-own-table.md): a draft may have no club

## Context

The import made a club page for every account it found an event on, owned by the
platform admin. Real clubs then could not connect their own account. And an event
it was unsure of stayed in a table that no screen showed, so it was lost.

Arpan decided: no new club pages; an event goes to the club whose Instagram handle
matches; an event whose club is not certain is a draft for the platform admins; one
without a time or a place is a draft for whoever runs the club, unless the post says
the place is still to be announced.

## Options considered

For where the unsure events wait:

- **A review queue of its own**, over `instagram_event_candidates`. A second screen
  and a second way to edit, preview and publish an event.
- **Event drafts** (chosen). The form, photos, preview and publish step exist. The
  cost is that a draft may now have no club, which only a platform admin can see.

For accounts with no club page:

- **Skip them.** Cheaper, and nobody learns that the club is missing.
- **Draft for the platform admins** (chosen; recommended by Claude, for Arpan to
  confirm). Lowering the number of accounts on the admin page limits how many.

## Decision

`InstagramClubMatcher` answers with one club or with a reason in words. Nothing in
the import calls `ClubService.createOwnedBy`. What does not pass
`CandidateRules.publishBlockers`, or has no certain club, becomes a row in
`event_drafts` with its reasons and its Instagram link.

## Consequences

- `event_drafts.club_id` may be null, for an import only (a CHECK says so).
  `canManageEventDraft` refuses such a draft to everybody but platform admins.
- An imported draft nobody touched leaves when its event is over, or after 30 days
  without a date. A deleted one is remembered, so the event does not return.
- Clubs the import made before stay. Until somebody else runs one, its drafts show
  on the admin page too.

## Revisit when

The admin list grows faster than anybody clears it: then skip accounts with no
club page.
