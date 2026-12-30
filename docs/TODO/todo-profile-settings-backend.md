# Backend and database work behind My events, the profile and Settings

**Found:** 2026-12-29, while those pages were rebuilt in design C. Nothing here
was changed: this is the list for a later unit of work.

The pages work today with the API as it is. Each item says what is missing, what
the page does meanwhile, and whether the database changes.

| # | What | Database | Priority |
|---|---|---|---|
| 1 | The interests the design shows but the catalogue lacks | New migration | P2 |
| 2 | A Tech club category, and shorter names | New migration | P2 |
| 3 | A student cannot save more than 76 interests | No | P2 |
| 4 | Change your email address | Perhaps | P2 |
| 5 | Close your account | Perhaps | P2 |
| 6 | The email update switches are saved, but no email is sent | New migration, probably | P2 |
| 7 | A profile photo | New migration | P2 |
| 8 | A profile other people can see | No | P2 |
| 9 | Degree names | No, unless stored values are converted | P3 |

Any migration is a new file, V48 or later. V20, V24, V26 and V27 are applied and
must not be edited. Read
[`database-lifecycle`](../../.claude/skills/database-lifecycle/SKILL.md) first.

## 1. Interests

The catalogue has 92 interests in 12 groups. The design was drawn with others:

| In the design | In the catalogue today |
|---|---|
| Skiing | Ski & snowboard |
| Swing dance | Dance |
| Street food | Food tours |
| Nightlife, Comedy, Festivals | Nothing |
| Groups: Going out, Outdoors, Making things, Moving, Hanging out | Academic & career, Arts & culture, Music, Sports & fitness, Food & drink, Games, Community & causes, Identity & community, Languages, Outdoors, Technology, Social |

**Arpan decides:** keep the 12 groups and add the missing interests (recommended,
an insert), or regroup everything. The same list tags clubs and events and feeds
the planner, so regrouping changes those as well.

*Example.* Adding Nightlife is one row under Social. It then appears in the
picker, on the club and event forms and to the planner with no frontend change.

`InterestCatalogueIT` counts the rows, so it changes with the migration.

## 2. Club categories

- **Tech does not exist.** `club_categories` has 13 rows
  (`V24__insert_club_categories.sql:17`) and none is about technology. It needs a
  row, and then each technology club has to be filed under it.
- **Names.** Arpan chose Sports and Athletics, and Culture. Only the clubs page
  knows those (`club-directory.ts:12`); the forms still show Athletic and
  Recreational Sports Clubs. Updating `label` and leaving `slug` alone makes every
  page agree, and the frontend's list of exceptions can go.

## 3. The limit on interests

`UserProfileService.MAX_INTERESTS` is 76 (`UserProfileService.java:43`) and the
picker offers 92, so a student who picks 77 is refused on saving
([BUG-068](../bugs/bugs.md#bug-068)). It gets worse with every interest item 1
adds. Compare with the size of the catalogue instead of a number.

## 4. Change your email address

`UserController` has `GET` and `PATCH /api/v1/users/me`, and `PATCH` takes a name
only. The page shows the address, read-only, with *You can't change this here
yet.* The old page let you type one and said it was saved; it was not.

The address is what people sign in with, so the new one has to be proven with an
emailed code before it replaces the old. Needs a request and a confirm endpoint,
and somewhere to keep the pending address with its code.

## 5. Close your account

No endpoint. The page says so and points to the contact address in the privacy
policy. Decide first what happens to a club whose owner leaves (refuse, or force
a handover), and whether the row is deleted or made anonymous.

## 6. Email updates

The five switches are stored in `user_notification_preferences` (V21) and read
by nothing. *Event reminders*, *Club announcements*, *New events from your
clubs*, *Weekly digest* and *Product news* each need a job that sends them, a
record of what was sent so nothing goes out twice, and a link to unsubscribe.

Until then a student can switch on an email that never comes. Hiding the page is
the alternative; Arpan decides.

## 7. A profile photo

No column and no upload endpoint, so the page draws initials. Club logos already
go to S3, so it is the same path with another owner
([BUG-042](../bugs/bugs.md#bug-042)).

## 8. A public profile

*On your profile, show: My interests, My social links* are saved and control
nothing, because `/profile` is only ever your own. Needs a public read endpoint
that honours both. No new columns.

## 9. Degree names

The design shows *Bachelor of Arts*. The list offers *Bachelor's*, *Master's* and
so on (`lib/profile-options.ts`), and the column is free text, so new names are a
frontend change. Profiles saved with the old names keep them unless a migration
converts them.
