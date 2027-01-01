# Custom dates for events

**Status:** built, awaiting review · **Date:** 2027-01-01

Arpan asked for this on 2027-01-01. This spec was written with the code and is
approved by merging. It adds to
[drafts and repeating events](2026-12-31-drafts-and-repeating-events.md).

## Goal

A club puts an event up on dates that follow no pattern, such as five evenings and
a Sunday afternoon, or a weekly meeting that stops for midterms.

## Out of scope

- Marking McGill's breaks and holidays in the calendar
- Two times on the same day
- Taking a date that is up away in the calendar

## Decisions taken

Arpan:

- the When section keeps its look, and the Repeats menu gets Custom, on both the
  create and the edit page
- Custom opens the calendar the site already has, to pick dates in
- each date can have its own times, and does not have to

Implementing agent, for review:

- the calendar is in the form, not in a popup, with the dates and their times beside it
- choosing Custom after Every week fills in the weekly dates, to take the weeks off out
- the edit page only adds dates. Deleting a date stays on the club's events, because
  people may be going
- a new date gets the event's photos, and followers get no email about it
- an event that repeats already can only get custom dates, and then reads as having
  several dates
- changing this and later dates leaves a start or a length that one date has of its own
- at most 60 dates, within a year

## Verification

`EventSeriesIT`, `EventForm.test.tsx`, `node scripts/verify.mjs --all --full`, and the
create and edit pages in a browser at 1440, the create page at 390.

## Rollout

Backend first, with V64: the old one refuses Custom and has no address for new dates.
