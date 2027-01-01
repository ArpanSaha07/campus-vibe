# Promote a club from its editor

**Status:** shipped (PR 138) · **Date:** 2027-01-01

Arpan asked for this on 2027-01-01. This spec was written with the code and is
approved by merging.

## Goal

Whoever runs a club can put it on the homepage, or take it off, on the Club page
of its dashboard. Before, only a platform admin creating a club could, and nothing
could take one off.

## Out of scope

- Promoted in a club proposal taking effect on approval
- A list of the promoted clubs on the admin page

## Decisions taken

Arpan:

- the checkbox is in the club editor
- when the homepage is full, no other club can be promoted, and the form says:
  Maximum reached. Contact the platform admin if you want to show your club on the
  homepage.

Implementing agent, for review:

- the maximum is four, as many as the homepage shows
- the owner, a club admin and a platform admin can all set it, as with every other
  field there; a platform admin meets the same maximum and makes room by taking
  another club off
- Start a club page stops at the same maximum, for an admin and for a proposal
- the change is in the club's activity as homepage spot

## Verification

`node scripts/verify.mjs`; `ClubCreationFlowIT` and `ClubEditForm.test.tsx` cover the
maximum, making room and leaving the setting alone.

## Rollout

Backend first: the old one ignores the new field and the form would say Saved.
