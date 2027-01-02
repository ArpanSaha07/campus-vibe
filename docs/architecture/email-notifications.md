# Email notifications

**Code as of:** `2dc4eae`, 2026-12-31, plus the registration count (PR 140) and registration reminders (V66), 2027-01-01.
**Code:** `backend/.../notification/`, `backend/.../mail/`,
`clubadmin/ClubRequestMailer.java`, `club/ClubDeletionMailer.java`, `V51__create_email_deliveries.sql`,
`frontend/app/components/unsubscribe/`
**Tests:** `NotificationJobsIT`, `ClubRequestAnswerMailIT`, `ClubDeletionIT`, `SmtpMailSenderTest`,
`Unsubscribe.test.tsx`, `EmailUpdates.test.tsx`
**Spec:** [2026-12-30](../specs/2026-12-30-email-notifications.md) · [2026-12-31](../specs/2026-12-31-club-event-management.md)
**State:** built, and off until Arpan sets the properties below

## For Arpan

| Email | Who | When, Toronto time | Switch in Settings |
|---|---|---|---|
| Event reminder | Everyone going | About 24 hours before, once per start time | Event reminders |
| New events from your clubs | Followers | 17:00, at most one a day | New events from your clubs |
| Weekly digest | Everyone, until they turn it off | Sunday 17:00, up to 8 events | Weekly digest |
| Registration opens, or tickets go on sale | Who pressed Remind me and is not going yet | About an hour before, or within minutes when the club opens it early | Registration reminders |
| Registration now opens at another time | The same | 5 minutes after the club saves it | Registration reminders |
| Registration closes tomorrow | The same, unless the event is full or was open for less than 36 hours | About 24 hours before | Registration reminders |
| Tickets go on sale tomorrow, with no link to buy one | The club's owner and admins | About 24 hours before | Events you run |
| An event you saved or are going to moved | Everyone who had it before the change | 5 minutes after the club saves a new start or place | Changes to your events |
| An event you run is close | The club's owner and admins | 24 hours and 2 hours before | Events you run |
| How your events are doing | The club's owner and admins | Monday 09:00, or every day at 09:00 when somebody new joined, or never | Events you run, and how often |
| Club request approved or rejected | The person who asked | At once | None |

*Example.* The Instagram import adds five events on Tuesday to clubs Sam follows.
Sam gets one email at 17:00 listing five. If Sam turned that switch off at 16:59,
Sam gets nothing.

### Turning it on

These are Elastic Beanstalk properties, which reach the app when it restarts.

1. `EMAIL_NOTIFICATIONS_ENABLED=true` and `EMAIL_NOTIFICATIONS_ONLY_TO=<your
   address>`. Only you are sent anything. Say you are going to an event that
   starts in 4 to 23 hours; the reminder comes within 15 minutes.
2. Clear `EMAIL_NOTIFICATIONS_ONLY_TO`. Reminders and club events now go to
   everyone.
3. For the digest, first set `EMAIL_MAILING_ADDRESS` to
   `853 Sherbrooke St W, Montreal, Quebec H3A 2A7`, the McGill Arts Building, which Arpan
   chose on 2026-12-29. Mail sent there has to reach CampusVibe. **The digest is not sent while it is blank**, because
   Canada's anti-spam law asks for one in commercial email. Arpan asked AWS to
   change the account's mail type to Marketing on 2026-12-29; wait for that to be
   approved.

The club request answers, and the email that tells platform admins a club is waiting for review, need none of this: they go out as soon as this ships.

## How it works

`NotificationScheduler` calls `NotificationJobs.run(now)` every 15 minutes. The
job asks what is due at that moment, rather than being woken at 17:00 to send, so
a deploy at 17:00 makes an email late instead of losing it. Club events may still
go out until 22:00, and the digest until Monday 17:00.

`EmailDeliveries.claim` is one SQL statement that every notification passes
through just before it is sent. It inserts the row for this person, kind and key,
and does nothing if the switch is off, the address is unproven, or the email was
already sent. That one place is why:

- **a switch works at once**, even halfway through sending to everyone else;
- **nothing is sent twice**, even by two servers during a deploy;
- **a failed email is tried three times** and then left.

A row stuck on `CLAIMED` is a server that stopped mid-send. It is not retried,
because the email may have gone out. After five failures in a row the run stops,
so an SES outage does not use up everyone's three tries.

`EmailTemplate` writes every email twice, as HTML and as plain text. The look is
light, unlike the site: white, thin lines, a date tile and one pink button. Arpan
approved it on 2026-12-29 in place of a dark one. An email about one event leads
with its title, day and place; one about several is a list. The logo and the pin
are the only images, since many mail apps block them. They are served from
`frontend/public/email/`, so **do not move or rename those files**: emails already
sent point at them.

Event links use the stored public slug, including the single-event button,
list rows and plain-text body (`EmailTemplate.java:77`, `:147`, `:193`).
`NotificationJobs.java:57` selects `e.slug` into `EventLine`; numeric ids still
identify deliveries. See [event URLs](api-and-caching.md#event-url-slugs---adr-037).

### A moved event

`EventService.noteMove` stamps `time_changed_at` and `place_changed_at` (V58) when
an edit changes the start, or the place, room or address, of an event that is not
over. The job waits five minutes, so that a club fixing a typo sends one email, and
gives up after six hours. Only people who saved or joined before the change are
told, which is why V56 records when that happened. The stamp is part of the
delivery key, so a second move is a second email.

A repeating event is one event per date. New event emails and the digest name only
its next date, and moving several dates in one edit is one email, about the first
date that person has.

*Example.* The chess club moves Blitz night from Room 5 to Room 9 at 14:00 and to
Room 7 at 14:03. Everyone going gets one email at about 14:15 that says Room 7.

### Registration reminders

Remind me writes a row in `user_registration_reminders` (V66) and saves the event.
Saving alone never sends one of these emails (Arpan, 2027-01-01); the bell tells both.
Four rules in `NotificationJobs` are easy to undo by accident:

- **They run first.** A place can be gone minutes after registration opens, and the
  other emails can take a while.
- **The key holds the moment it opens**, so the email before and a late one after are
  the same email, and a new opening is a new one.
- **`registration_opens_changed_at` is stamped only when somebody could be waiting**
  (`Event.changeRegistration`): the old or the new opening is ahead. Taking the opening
  away opens registration at once, and that is told as open.
- **Dates of a repeating event that open together are one email**, about the first.

*Example.* Ski day opens on Friday at 12:00. Sam pressed Remind me and gets one email
at about 11:00. On Wednesday the club moves it to Saturday: Sam is told within 20
minutes, and gets the opening email on Saturday instead.

### The club's team

`sendTeamBeforeEvents` and `sendTeamSummaries` write to every active owner and
admin, with how many are going and how many saved. The choice of how often is in
`user_notification_preferences.team_update_frequency` (V59): `BEFORE_EVENTS`,
`WEEKLY` (the default) or `DAILY`. The two emails before an event come with all
three; only the switch turns them off. For an event with a ticket link the count
is of people who say they have a ticket, or registered when the event is free.

The bell shows the same news without any email: `lib/notifications.ts` works it out
from `GET /api/v1/clubs/{clubId}/event-counts` and the change times in
`MyEventDTO`.

## Unsubscribing

The footer link opens `/unsubscribe`, which asks for one press. Mail apps with
their own Unsubscribe button POST to `/email/unsubscribe`, which `next.config.ts`
passes to the API (RFC 8058). Neither needs a sign-in: the token is the kind and
the user id, signed with `jwt.secret`. It never expires and can only turn one
switch off. **Changing `jwt.secret` breaks the links in emails already sent.** A
GET changes nothing, because mail scanners open every link.

## Decided against

- **An email per new event.** One import would fill an inbox.
- **`@Scheduled` at 17:00.** A restart at that minute would lose the day.
- **A mail queue service.** The table does the job for one server and one SMTP
  connection at a time.

## Known gaps

1. Club announcements and Product news have no email, because nothing in the app
   can write either. Settings hides both switches and keeps their stored values.
2. Someone who joins an event 3 to 24 hours before it gets the reminder within 15
   minutes, which reads a little like a confirmation. RSVPs store a time
   since V56, so the job could now skip them.
3. Each email opens its own SMTP connection, so expect about two or three a
   second. That is minutes for a thousand people. Reminders wait behind a digest
   run that is still going.
4. A cancelled event sends nothing (CEM-11), and neither does a deleted one.
5. Digests share a sender with sign-in codes, which McGill already files as Junk.
   `EMAIL_DIGEST_FROM` moves the digest to another address at the verified domain.
