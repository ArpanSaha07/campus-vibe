# Delete a club

**Status:** shipped (PR 128) · **Date:** 2026-12-30

Arpan asked for the feature to be implemented in one request, so the code is
written against this draft. It is approved by merging.

## Goal

A platform admin can delete a club, from the admin dashboard or from the club's
own dashboard, and it stays gone.

## Out of scope

- An owner deleting their own club, and archiving or undoing
- Emails to the followers or people going to an event
- Deleting the stored pictures of a single deleted event

## Decisions taken

- Platform admins only, and a delete rather than an archive: Arpan, 2026-12-30
- What goes, stays and stops: proposed in
  [ADR-036](../decisions/ADR-036-a-platform-admin-deletes-a-club-for-good.md)

- The owner and admins are emailed after the delete: Arpan, 2026-12-30. Not
  people only invited, or who left

## Files changed

`ClubDeletionService`, `ClubDeletionMailer`, `ClubController`, the activity log's page query,
`AccountClosureService`, the Instagram account queries, `V52`;
`admin/DeleteClub`, `admin/AdminClubs`, `/admin` and `/manage/{clubId}`.

## Verification

`ClubDeletionIT`, `DeleteClub.test.tsx`, `node scripts/verify.mjs --full`.
