# Weekly and notification emails

**Status:** approved by Arpan 2026-12-30, built the same day; not yet turned on · **Date:** 2026-12-30

## Goal

Students get the emails their settings page already offers: a reminder before an
event they are going to, a note when a club they follow adds events, and a weekly
digest. People who propose a club hear the answer. All of it is sent from
`no-reply@campusvibe-mcgill.com`, once each, and can be stopped in one click.

## What exists today

- SES sends real mail over SMTP: 50,000 a day, 14 a second, read 2026-12-28
  ([`connecting-ses.md`](../architecture/connecting-ses.md)). Nothing new is
  needed in AWS to send these.
- Sign-in codes, club invitations, removals and ownership transfers are sent.
- The five switches are saved in `user_notification_preferences` (V21). Nothing
  reads them, so no reminder, club or digest email has ever been sent.
- `SmtpMailSender` sends plain text with no custom headers, so it cannot carry
  an unsubscribe header. It logs a failure and tells the caller nothing.

## The emails

| Email | Who gets it | When (Toronto time) | Switch |
|---|---|---|---|
| Event reminder | Everyone going | Once, about 24 hours before. Not sent if the event starts in under 3 hours. A new start time earns a new reminder | Event reminders |
| New events from your clubs | Followers | At most one a day, 17:00, listing that day's new events | New events from your clubs |
| Weekly digest | Everyone, until they turn it off | Sunday 17:00: up to 8 events in the next 7 days, from followed clubs first, then matching interests, then popular ones. Skipped if there are none | Weekly digest |
| Club proposal or claim approved or rejected | The person who asked | At once, after the commit | None: they asked |

*Example.* Sam follows two clubs. The Instagram import adds five of their events
on Tuesday. Sam gets one email at 17:00 with five events, not five emails.

## Out of scope

- **Club announcements and Product news.** Nothing in the app can write either
  one, so there is nothing to send. Their switches are hidden until there is; saved
  values are kept.
- Notices for a cancelled event (needs event status, CEM-11) and for a moved one
- The official-email round trip (ADR-006) and in-app notification records
- Moving from SMTP to the SES API (ADR-013)

## Decisions taken

By Arpan, 2026-12-30:

- Send from `no-reply@campusvibe-mcgill.com`
- The weekly digest is on for everyone until they turn it off. The digest itself
  will be refined later
- A switch turned off in Settings must stop its email

Proposed here, approved with this spec:

- **Never twice.** A new table, `email_deliveries`, holds one row per person,
  email kind and key (the event and its start, the day, or the week), unique. The
  row is claimed before sending, so two servers during a deploy cannot both send.
- **Late, not lost.** The job looks every 15 minutes for what is due, so a
  restart at 17:00 delays an email rather than dropping it. A failed send is
  tried three times, then recorded as failed.
- **Its own scheduler thread.** The Instagram import runs on the only one today
  and could hold a reminder back for as long as it takes.
- **At most five emails a second**, leaving room under the limit of 14 for sign-in
  codes.
- **Unsubscribe without signing in.** A signed link in each footer and the
  `List-Unsubscribe` one-click headers. It turns off that one switch. The link
  opens a page with a button, because mail scanners open links on their own.
- **Verified addresses only**, HTML with a plain-text copy, in a light look
  (changed from the site's dark one by Arpan, 2026-12-29).
- **Off by default.** `EMAIL_NOTIFICATIONS_ENABLED` turns it on, and
  `EMAIL_NOTIFICATIONS_ONLY_TO` limits it to listed addresses for a first try.

## Open questions

1. **A mailing address for the footer.** Canada's anti-spam law asks for a postal
   address in commercial messages; an email address does not count. It does not
   have to be a home address. **Answered 2026-12-29:** 853 Sherbrooke St W, Montreal, Quebec H3A 2A7
   (the McGill Arts Building).

## Risk: sign-in codes

McGill already files our codes as Junk. Digests that people ignore or report can
make that worse, because they share the sender. AWS suggests a separate subdomain
for bulk mail for this reason. This spec keeps `no-reply@` as asked; the sender of
each kind is a setting, so the digest can move later without a rewrite.

The SES account was approved for transactional mail. Arpan asked AWS to
change the mail type to Marketing on 2026-12-29, and checked that the suppression
list covers bounces and complaints.

## Files expected to change

- `backend/.../mail/`: HTML, headers and a send result; `notification/` (new): the
  jobs, the templates, unsubscribe; `clubadmin/`: the two answers
- One migration, the next free number when the branch is pushed. V48 may be taken
  by the interests and categories work in progress
- `frontend/`: an unsubscribe page, and the settings page, which
  PR #121 rewrites. This work starts after #121 merges, or on top of it
- `contracts/api-dto-fields.json` only if a DTO changes

## Verification

- `node scripts/verify.mjs --all --full`
- ITs: each switch off sends nothing; two runs at once send one email; a failed
  send is retried; the unsubscribe link works signed out, and a changed one is
  refused; an unverified address gets nothing
- In production, with `EMAIL_NOTIFICATIONS_ONLY_TO` set to Arpan: one of each
  arrives, and Gmail's Show original shows DKIM and DMARC pass

## To update at wrap-up

`connecting-ses.md`, `user-profiles.md`, a new `email-notifications.md`,
`product.md`, `todo.md` and item 6 of `todo-profile-settings-backend.md`; ADR-004's
trigger; the STATUS line.
