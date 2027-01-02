# Choose which events the homepage shows

**Status:** shipped · **Date:** 2027-01-02

Arpan approved the proposal on 2027-01-01 (Montreal time), before the code.

## Goal

A platform admin chooses which events the homepage shows first. Before, one event in
the next seven days hid every later one.

## Out of scope

- Clubs asking for a place (queued in `todo.md`)
- An order of its own for the chosen events: they stay in date order
- Hiding an event that was not chosen

## Decisions taken

Arpan:

- a checkbox on the event page, for platform admins only
- with fewer than five chosen, the soonest other events fill the rest
- on a phone, Featured goes on with every other event as the person scrolls
- from the proposal: a Featured filter the homepage opens on, This week meaning this
  week only, five at most, a repeating event counting once with all its dates, and the
  banner using the chosen events first

Implementing agent, for review:

- the other filters still show five on a phone
- an event that is over holds no place, and cannot be chosen
- dates added to a chosen event are chosen too, and a club editing it changes nothing

## Known limits

- The homepage loads 100 events, so the phone's list ends there. The link to all
  events has the rest.
- A chosen event that is over and is then moved to a later day is chosen again.

## Verification

`HomepageEventsIT`, `HomepageCheckbox.test.tsx`, `HomePage.test.tsx` and
`event-filters.test.ts`; choosing, filling up and scrolling in a browser against the
real backend, at 1440 and 390 pixels.

## Rollout

Backend first: until it is up, ticking the box answers with an error. No migration:
`events.promoted` is from V3 and nothing could set it.
