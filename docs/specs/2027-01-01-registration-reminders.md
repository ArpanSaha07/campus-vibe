# Remind me when registration opens

**Status:** shipped · **Date:** 2027-01-01

The second part of [registration dates](2027-01-01-registration-dates.md). Arpan approved
both on 2027-01-01.

## Goal

Before registration opens, the button on an event is Remind me. Whoever presses it gets
an email about an hour before it opens, and can put the opening in Google Calendar.

## Out of scope

- Reading the dates from Instagram posts
- Showing openings in My calendar
- Setting a reminder by asking the planner

## Decisions taken

Arpan:

- the opening email comes about an hour before
- one closing email, a day before, only to people who pressed Remind me
- saving an event gives the bell only, never these emails

Implementing agent, for review:

- Remind me also saves the event, and taking the heart off takes the reminder off
- a changed opening is emailed too, with a note to fix the calendar entry by hand
- the closing email is skipped when the event is full or was open for under 36 hours
- clubs see how many want a reminder, not who
- a club selling tickets without a link is told a day before the sale starts
- the emails have their own switch, Registration reminders, on by default

## Verification

`node scripts/verify.mjs --all --full`; `NotificationJobsIT`, `RegistrationDatesIT`,
`EventControls.test.tsx` and `notifications.test.ts`.

## Rollout

V66 adds a table and two columns. The backend first: the button needs its endpoint.
