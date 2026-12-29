# UX review of design C, before the build

**Date:** 2026-12-29 · **Reviewed:** the 16 approved *Dance Floor* frames (home,
event, clubs, planner, notifications, invite, sign up; desktop and phone)
· **Code as of:** `2ee1bd2`

**Question asked by Arpan:** will students find it easy to move through the app
and find the important features?

**Answer:** yes for discovering, following, planning and inviting. Three things
had no way in at all (your own events, running a club, the legal pages on a
phone); the build adds one menu that fixes all three. Two screens students
reach constantly, the events list and the club page, have no new design yet, so
they are the largest remaining risk.

This is an expert walkthrough of the frames and the existing site, not a test
with students. Five short sessions with students would be the next proof; the
tasks below can be used as the script.

## The walkthrough

Steps count taps or clicks from the home page.

| A student wants to | Phone | Desktop | Verdict |
|---|---|---|---|
| See what is on tonight | 1, the Tonight chip | 1, the Tonight chip | Easy |
| Find free food | 1, the Eat free tile | 1, the Free food chip | Easy, if clubs tag their events |
| Open an event and say they are coming | 2 | 1 from the banner, 2 from a card | Easy |
| Follow a club they know | 2, the Clubs tab then Follow | 2, plus the name filter | Easy |
| Ask the AI planner | 1, the disco ball | 1, always in the header | Easy, and repeated on the home page |
| Bring a friend | 3 | 3 | Easy, the button says Invite friends |
| Find an event they saved | 1, the heart | 1, the heart | Easy |
| Find events they are going to | no way in | no way in | **Blocked, fixed in the build** |
| Manage the club they run | no way in | no way in | **Blocked, fixed in the build** |
| Answer an invitation to run a club | no way in | no way in | **Blocked, fixed in the build** |
| Look past this week | 1, but the page is the old design | same | Works, looks like another site |
| Read about a club before following | 2, but the page is the old design | same | Works, looks like another site |
| Read the privacy policy | no way in | footer | **Blocked on phones, fixed in the build** |

## Problems found, and what was done

| # | Problem | Severity | What the build does |
|---|---|---|---|
| 1 | The You tab and the avatar were drawn without a destination, and My events, My clubs, Manage club, Invitations, Admin and Sign out lost their place in the header | High | Both open one account menu with those links. The two club-running links appear only for people who run a club |
| 2 | About, Terms and Privacy are in the desktop footer only | Medium | They are at the bottom of the same menu on phones |
| 3 | The search icon on phones had no screen behind it | Medium | It opens the search field under the header, with the same suggestions as desktop |
| 4 | A chip can lead to an empty list, for example Workshops in reading week | Medium | The list says so in words and offers all events. If the whole week is empty, the next events are shown instead |
| 5 | Signing up to follow a club would lose the click that asked for it | Medium | The follow, save or spot is completed right after signing in |
| 6 | Hearts always started empty, even on saved events | Medium | Every heart and every spot button on the new pages reads one shared list |
| 7 | An event that is full still offered a spot | Low | The button says Event is full |

## For Arpan to decide

These change the design, so they were not changed in the build.

1. **The events list and the club page need a design C version.** *See all
   events*, the Events tab, search results and every club card lead to them.
   They are the next pages to design.
2. **Two different actions are both called saving.** The heart saves an event for
   later, and *Save your spot* says you are coming. A student who taps *Save your
   spot* may look for it under the heart. Suggested wording: *I'm going* for the
   spot, *Save* for the heart. The button does change to *You're going* once
   tapped, which softens this.
3. **The clubs page has two search fields on desktop**, the header search and
   *Filter clubs by name*. The label keeps them apart, but watch for it in
   student sessions.

## What already works well

- One job per screen, and the main button is always pink.
- The same five places are at the bottom of every phone page.
- Browsing never asks for an account; only actions do, and the prompt names the
  action, for example *Sign up to follow Hack Club*.
- Every colour pair used for text passes 4.5:1, and touch targets are 44px.
