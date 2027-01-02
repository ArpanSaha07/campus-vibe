# Registration dates

**Status:** shipped · **Date:** 2027-01-01

Arpan asked for this on 2027-01-01 and approved the plan the same day.

## Goal

A club that takes registration, or sells tickets, can say when that opens and when it
closes, apart from the date of the event. People see both dates on the event page, and
cannot take a spot before or after.

## Out of scope

- Remind me: the button, the emails and the bell have [their own spec](2027-01-01-registration-reminders.md)
- Reading the dates from Instagram posts
- Changing the dates of a whole series at once from the edit page

## Decisions taken

Arpan:

- only for events that need registration, never for one anybody can walk into
- the club sets and changes the registration and its dates on the edit event page too
- openings stay out of My calendar
- once registration has closed, a white button under Registration is closed says Already
  registered? Set as going, on every event that is not full or over

Implementing agent, for review:

- the form asks Do people need to register? for a free event. Yes shows the link, still
  optional, and the two dates, both optional
- a closing date without a time closes at 11:59 PM
- a repeating event has the same days for every date, or as long before each one. Weekly
  events start as the second, custom dates as the first
- the server takes a late spot once registration has closed: the student knows better
  than the site. A ticketed event asks Already have a ticket? Set as going
- a card says when registration opens, and when it closes only in the last two days
- the status is worked out from the dates on every read, never stored

## Verification

`node scripts/verify.mjs --all --full`; `RegistrationDatesIT`, `registration.test.tsx`
and `event-form.test.ts` cover the rules.

## Rollout

V65 adds two columns that may be null. The backend first: an older one ignores the dates.
