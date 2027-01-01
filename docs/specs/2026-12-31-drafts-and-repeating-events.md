# Drafts and repeating events

**Status:** shipped (PR 134) · **Date:** 2026-12-31

Arpan asked on 2026-12-30 for repeating events and draft event pages, after
[clubs see who is coming](2026-12-31-club-event-management.md). This spec was
written with the code and is approved by merging.

## Goal

1. **Drafts.** A club saves an event half finished, with its photos, previews the
   page, and publishes it later. Only the club's team sees it before that.
2. **Repeating events.** A club enters a weekly event once.

## Out of scope

- Taking a published event back to a draft, and archiving one
- Publishing a draft by itself at a set time
- Making an event that is already up repeat, and repeating on several days a week

## Decisions taken

- Drafts have their own table: [ADR-038](../decisions/ADR-038-event-drafts-live-in-their-own-table.md)
- Each date is an event: [ADR-039](../decisions/ADR-039-a-repeating-event-is-one-event-per-date.md)
- Implementing agent, for review:
  - every week, every two weeks, or every month on the same weekday, such as the
    second Tuesday; for up to a year
  - the clock time stays the same when daylight saving starts or ends
  - a draft keeps anything that was typed; what is missing is asked for when it is published
  - publishing is in the form and not in the list of drafts, beside what is missing
  - the home page, search, the planner, a club's page and the emails show the next
    date only; the Events page and the club's dashboard show every date
  - moving several dates at once is one email and one line in the bell
  - moving or removing a photo an event already has changes that date only
  - at most 100 drafts per club

## Verification

`node scripts/verify.mjs --all --full`, and in a browser at 1440 and 390: a draft
saved with a photo and no date, reopened, published as a weekly event, the other
dates on its page, one row on the home page, and the edit and delete choices.

## Rollout

Backend first, so V60 and V61 and the draft endpoints are there when the new
screens ask for them.
