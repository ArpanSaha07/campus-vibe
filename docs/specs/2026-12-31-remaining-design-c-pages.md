# The remaining design C pages

**Status:** shipped (PR 131) · **Date:** 2026-12-31

Arpan asked for the pages to be built from the approved canvas, one at a time,
each working before the next. It is approved by merging.

## Goal

Every page that was drawn in design C and not yet built is built: events list,
search, My clubs, account menu and You page, create and edit event, Clubs you
manage, Invitations, the club dashboard with hand over, Admin, About and the
error page.

## Out of scope

- `/dashboard`, `/account-closed` and `/unsubscribe`, which have no drawing
- The Promoted checkbox taking effect, and reordering photos

## Decisions taken

- Arpan, 2026-12-31: one page at a time, each working end to end; the home page
  asks *What's your vibe?* instead of *Find your vibe*
- Arpan, 2026-12-29: the Events page lists only upcoming events
- Implementing agent, for review:
  - the drawings show a room, an address, directions and Good to know, which no
    column held, so the backend gained them (V55, all optional)
  - the drawn activity page shows club and event edits, so they are logged now
  - a club photo can be removed or made the banner; ten at most in the editor
  - a description and a place are required to create an event, and the end
    starts two hours after the start
  - on a phone the club dashboard is a list with a back arrow
  - deleting, removing and rejecting ask once, in place
  - the setup steps show until a club's first event
  - Admin keeps the club list and the number of accounts to import, which the
    drawing left out
  - one error page for every route, in place of four that differed

## Verification

`node scripts/verify.mjs --all --full`, and every page in a browser at 1440,
1024, 768, 390 and 320, signed in as a student, a club owner, a club admin and a
platform admin. The Import now button was not pressed against Instagram: there
is no key for it outside production.

## Rollout

Backend first, so V55 is there when the event form sends the new fields.
