# ADR-036 — A platform admin deletes a club for good

**Status:** 📝 Proposed 2026-12-30 — awaiting Arpan
**Date:** 2026-12-30
**Decided in:** Arpan's request that a platform admin can delete a club. He
settled who and that it is a delete; what goes with it is proposed here.
**Implemented in:** `ClubDeletionService.java`, `V52`, `DeleteClub.tsx`

## Context

Nothing could remove a club (CEM-04), so a duplicate or a folded club stayed
public for good. The open question, D-4, was who may, and what happens to its
events, followers and activity log.

## Options considered

1. **Archive it.** Can be undone. Every public read, search, the planner, the
   emails and the import must then skip archived clubs, and missing one shows
   it. The address stays taken.
2. **Delete it and refuse while it has events.** Safer, and useless for an
   imported club, which always has events.
3. **Delete it with its events.** The database already cascades from `clubs`.

## Decision

Option 3, for platform admins only. An owner cannot delete their own club.

- **Goes:** the club, its events, RSVPs, saves, follows, team, and stored
  pictures.
- **Stays:** the activity log, which the governance spec (§22) says nobody may
  delete, with an entry for the deletion. A new club at the same address does
  not show it.
- **Stops:** the club's Instagram account is no longer imported. Otherwise the
  next run would find an event there and create the club again.

*Example.* An admin deletes *@mcgillhacks*, a club the import made. Its nine
events go too, and tonight's run skips the account. If the real club later
connects `mcgillhacks` from its dashboard, imports start again. If another club
already names that account in its links, the account is left for that club.

## Consequences

- There is no undo short of a database backup, kept 7 days. The page asks once
  and says how many events and followers go.
- The owner and admins get an email (Arpan, 2026-12-30). Followers and students
  going to an event are not told.
- The log names people through rows that go with the club, so
  `ClubDeletionService` writes the account id beside each name first. Closing an
  account can then still remove the name (ADR-035).

## Revisit when

A club is deleted by mistake, or owners ask to delete or pause their own club.
Archiving would be the answer to both.
