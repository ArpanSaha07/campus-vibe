# Backend and database work behind My events, the profile and Settings

**Found:** 2026-12-29, while those pages were rebuilt in design C. **Most of it
was settled the same day**, by Arpan's decisions below. What is left is marked below.

| What | State |
|---|---|
| Interests the design shows but the catalogue lacked | Done: Nightlife, Comedy and Festivals (`V48`) |
| A Tech club category | Done (`V49`). No club is moved into it: the club pages will be recreated |
| The limit on interests | Done: 20 per student ([BUG-068](../bugs/fixed_bugs.md#bug-068)) |
| Close your account | Done ([ADR-035](../decisions/ADR-035-closing-an-account-deletes-the-person.md)) |
| A profile photo | Dropped: there will be no profile photo feature |
| A profile other people can see | Moved to *Friends feature* in [`todo.md`](todo.md), P3 |
| Degree names | Stay in the frontend for now, see below |
| Change your email address | **Left**, P2 |
| Send the email updates | Done, off until Arpan turns it on ([`email-notifications.md`](../architecture/email-notifications.md)) |
| Two club category names | **Left**, P3 |

## Change your email address

`PATCH /api/v1/users/me` takes a name only. The page shows the address,
read-only, with *You can't change this here yet.*

The address is what people sign in with, so the new one has to be proven with an
emailed code before it replaces the old. Needs a request and a confirm endpoint,
and somewhere to keep the pending address with its code.

## Email updates

The five switches are stored in `user_notification_preferences` (V21) and read
by nothing. *Event reminders*, *Club announcements*, *New events from your
clubs*, *Weekly digest* and *Product news* each need a job that sends them, a
record of what was sent so nothing goes out twice, and a link to unsubscribe.

Until then a student can switch on an email that never comes. Hiding the page is
the alternative; Arpan decides.

## Two club category names

Arpan chose Sports and Athletics, and Culture. Only the clubs page knows those
(`club-directory.ts:12`); the forms still show Athletic and Recreational Sports
Clubs. Updating `label` and leaving `slug` alone makes every page agree, and the
frontend's list of exceptions can go.

## Degree names

What a student picks is stored in `user_profiles.degree`. Only the menu lives in
the frontend (`DEGREES` in `profile-options.ts`), as a stored value and the label
people read. A label can change at any time. **A stored value must not**: older
profiles would keep the old text. The form still offers such a value to whoever
has it (`withStored`), so saving never clears it.

Move the list to a table when a second app needs it, or when something has to
filter or count by degree.
