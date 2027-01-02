# My calendar

**Status:** shipped · **Date:** 2027-01-01

Arpan asked for this on 2027-01-01, and approved the drawing before any code.

## Goal

Someone signed in opens My calendar from the account menu, or the You page on a
phone, and sees a month with the events they are going to on their days.

## Out of scope

- Saved events
- Adding or changing an event from the calendar
- A feed for other calendar apps

## Decisions taken

Arpan:

- only events marked as going, never the saved ones
- the grid has the page's background and light purple lines (`neon-lavender`); white
  lines were drawn too, and not chosen
- events are small tabs inside their day, several to a day, as in Google Calendar

Implementing agent, drawn in the design Arpan approved:

- weeks start on Monday, though the date pickers start on Sunday
- a tab has its club's colour, and a past event is dimmed
- an event of several days is one long tab
- a full day shows three events and how many more; a day opens a list of its events

Implementing agent, for review:

- an event that ends by 6 AM stays on the night it began, so a party until 3 AM is
  on one day
- the month is in the address, so coming back from an event opens the same month

## Verification

`node scripts/verify.mjs`; `month-events.test.ts` covers the placing and
`MyCalendarPage.test.tsx` the page.

## Rollout

Frontend only. It reads `GET /api/v1/users/me/events`, as My events does.
