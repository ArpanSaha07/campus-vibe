# ADR-035 — Closing an account deletes the person, and the club keeps its history

**Status:** 📝 Proposed 2026-12-29 — awaiting Arpan
**Date:** 2026-12-29
**Decided in:** Arpan's request that closing an account delete everything about
the account, and refuse platform admins, club owners and club admins with a
message each.
**Implemented in:** `AccountClosureService.java`, `V50`, `CloseAccount.tsx`

## Context

Nearly every table that belongs to a person cascades from `users`, so deleting
that row takes the profile, saved events, follows, plans and sessions with it.

The club activity log does not. It has no foreign keys on purpose, copies names
and addresses into each entry, and a trigger refuses any change
(`V17__create_club_audit_logs.sql`), so that nobody can hide what they did to a
club. Left alone, a deleted person stays named there for good.

## Options considered

1. **Leave the log as it is.** Nothing to build. The person asked for everything
   to go and their name and address stay.
2. **Delete the entries.** Nothing about the person remains, and an administrator
   could erase what they did to a club by leaving and closing their account.
3. **Keep each entry and remove the person from it.** What happened, to which
   club and when, all stay. The name reads *Deleted account*.

## Decision

Option 3. The trigger allows one kind of change: a transaction that has set
`campusvibe.erasing_account` may change who an entry names, and nothing else.
Deleting an entry is still refused.

*Example.* *Sarah removed michael@…* becomes *Deleted account removed michael@…*
after Sarah closes their account. The date and the action stay.

The account is deleted at once, with no waiting period. Someone who holds a
role is refused until they hand it on, so no club or platform is left with
nobody in charge.

## Consequences

- A new table that names a person must cascade from `users` or be cleared in
  `AccountClosureService`. `AccountClosureIT` reads every text column in the
  database after a closure, so an address left behind in a table it fills fails.
- Database backups keep a closed account until they expire, 7 days today.
- Emails already sent to a club's inbox cannot be taken back.
- A platform admin cannot close their account from the site: nothing in the app
  hands the platform to someone else yet. Queued in
  [`todo.md`](../TODO/todo.md).

## Revisit when

Someone closes an account by mistake and asks for it back. A waiting period of a
few days would be the answer.
