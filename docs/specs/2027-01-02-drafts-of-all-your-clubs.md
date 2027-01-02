# The drafts of all your clubs in one place

**Status:** shipped · **Date:** 2027-01-02

Arpan asked for this on 2027-01-02. This spec was written with the code and is
approved by merging.

## Goal

Someone who runs several clubs, such as a platform admin who also owns clubs, sees
the draft events of them all on one page, instead of opening each club in turn.

## Out of scope

- Drafts of clubs the platform admin does not run. Imports that only a platform admin
  can finish stay under Events to check on `/admin`

## Decisions taken

Arpan: the drafts of every club a platform admin also owns are in one place in the
club admin's dashboard.

Implementing agent, for review:

- the place is a Drafts tab on Clubs you manage (`/manage`), beside the clubs
- it is for anyone who runs more than one club, and covers clubs they own and clubs
  they help run. Someone with one club still goes straight to its dashboard, which has
  its own Drafts tab
- the last changed comes first, and each draft names its club
- saving or leaving a draft opened there returns there

## Verification

`node scripts/verify.mjs`; `EventDraftsIT` covers whose drafts are listed and
`ManagePage.test.tsx` the tab.

## Rollout

Backend first: until it is up, the tab says Drafts didn't load.
