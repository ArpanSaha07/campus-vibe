# Clubs see who is coming, and hear about it

**Status:** shipped (PR 132) · **Date:** 2026-12-31

Arpan picked parts 1, 2, 4 and 5 of a proposal on 2026-12-30 and asked for the
code directly, so this spec was written with it and is approved by merging.

## Goal

A club knows how many people are coming to each event and who they are, for free
and paid events alike, without CampusVibe selling a ticket.

1. **Free events.** A student presses Save your spot. The club sees the names, the
   count, and how many people saved the event.
2. **Paid events.** The club pastes its ticket link. Get tickets opens it, and
   CampusVibe then asks whether the student got one. Yes puts them on the list.
3. **The club's team is told** a day and two hours before each event, and chooses
   how often it hears more.
4. **Students are told** when an event they saved or are going to moves.

## Out of scope

- Selling tickets, taking payment, or reading sales from Showpass or Zeffy
- Turning ticket links found in Instagram posts into the button
- Repeating events and drafts, which are the next unit
- Telling anyone that an event was deleted

## Decisions taken

- Arpan, 2026-12-30: CampusVibe must not become a ticketing platform
- Arpan, 2026-12-30: owners and admins are notified at least 24 hours and 2 hours
  before, with a setting for how often, and see going and saved counts
- Arpan, 2026-09-15: a club sees names only, never an email address
- Implementing agent, for review:
  - the setting is per person and not per club; the default adds a summary every
    Monday at 09:00; the daily one is only sent when somebody new joined or saved
  - people who only saved an event are counted, never named
  - a full event and an ended event refuse a new spot; an event with a ticket link
    is never full, because only the ticket page knows
  - a new start or a new place is news; a new end time is not
  - the event page says that the club sees the names, and the privacy policy does too

## Verification

`node scripts/verify.mjs --all --full`, and in a browser at 1440 and 390: the
ticket button and its question, the people page, the club dashboard, the settings,
the bell for a student and for a club owner, and a move saved through the form.
No email was sent through SES: emails stay off until Arpan turns them on.

## Rollout

Backend first, so V56 to V59 are there when the new screens ask for the counts.
The emails need the properties in
[email-notifications.md](../architecture/email-notifications.md#turning-it-on);
the bell works without them.

## Added 2027-01-01: a registration link for free events

Arpan asked for a registration link when Free is chosen, which Save your spot then
opens. It is optional: without one, Save your spot keeps the spot on CampusVibe.

- It is stored in `events.ticket_url`, so there is no migration. The price says
  which kind of page it is (`SignUp.java:17`, `signUpOf` in `event-text.ts`).
- Implementing agent, for review: as with tickets, CampusVibe asks Did you register?
  after opening the page, and Yes puts the student on the club's list. Such an event
  is never shown as full, because only the club's page knows.
