# Instagram events: existing clubs only, and drafts to check

**Status:** shipped (PR 137) · **Date:** 2026-12-31

Arpan asked for this on 2026-12-31. This spec was written with the code and is
approved by merging.

## Goal

An event from Instagram appears on a club page that already exists. When the import
is not sure whose event it is, or the post leaves out the time or the place, a
person finds it as a draft, with what was read and what to check.

## Out of scope

- Removing the clubs the import made before
- Telling a club by email or in the bell that a draft waits
- Turning a link in the post into the Get tickets button
- Remembering that an account belongs to the club an admin picked

## Decisions taken

Arpan:

- the import makes no club pages; handles in the story are matched to the handles of clubs
- an event with no certain club is a draft on the platform admins' dashboard
- date, time, place, price, type, interests and Good to know are filled in when the
  post has them, and stay empty when it does not
- no time or no place means a draft, unless the post says the place is to be announced

Implementing agent, for review:

- accounts with no club page: their events are drafts for the platform admins
  ([ADR-042](../decisions/ADR-042-the-import-drafts-what-it-is-not-sure-of.md))
- either one missing, the time or the place, makes it a draft
- a place still to be announced is shown as TBD
- an event must have an end, so one the post does not give is the start plus two hours,
  and the description says it is an estimate. A draft leaves it empty
- what Claude was unsure of (date, time, place, price), a possible cancellation and a
  hard to read post are drafts too; before, nobody saw them
- a clear post replaces an untouched draft of the same event
- two clubs' events are one only at the same time, with nearly the same name and no
  places that disagree

## Verification

`node scripts/verify.mjs --all --full`; `InstagramImportIT` covers each rule above
from a read story to the event or the draft. Not covered: a run against the real
Instagram gateway and Claude, which needs both keys.

## Rollout

Backend first, so V63 and the new endpoints are there when the screens ask for them.
