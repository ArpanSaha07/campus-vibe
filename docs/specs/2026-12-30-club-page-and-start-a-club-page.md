# Club page and Start a club page

**Status:** shipped (PR 129) · **Date:** 2026-12-30

Arpan asked for both to be built in one request, after changing the design, so
the code is written against this draft. It is approved by merging.

## Goal

The club page and the form a club comes from follow design C. A club can be sent
for review with its logo and photos, and the platform admins hear about it.

## Out of scope

- Promoted taking effect on approval. The box is in the form and the reviewer
  sees that it was ticked
- Reordering photos, and a preview of the whole page for the reviewer
- Giving a category to the clubs that have none

## Decisions taken

- Arpan, 2026-12-30: one form, Start a club page, which replaces Create a club;
  logo and photo sections and a Promoted checkbox in it; More clubs shows clubs
  of the same category; the platform admins are notified of a submission
- Implementing agent, for review: a platform admin uses the same page but gets
  the club at once; at most five photos; a category is required; the admins are
  told by email and in the bell; More clubs shows up to four, most followed
  first, and is not there for a club with no category
- The proposal carries the pictures: [ADR-004](../decisions/ADR-004-two-paths-create-a-club.md),
  third amendment

## Files changed

`V53`, `clubadmin/ClubCreationRequest*`, `ClubRequestMailer`, `s3/MediaCleanup`,
`AccountClosureService`; `components/club-page/`, `ClubEventTabs`,
`CreateClubForm` with `ClubPreview` and `ClubPictureFields`,
`create-club/sent/page.tsx`, `admin/ProposalPictures`, `lib/notifications.ts`.

## Verification

`ClubProposalMediaIT`, `CreateClubForm.test.tsx`, `MoreClubs.test.tsx`,
`club-creation-requests.test.ts`, `notifications.test.ts`, and every page in a
browser at 1440, 1024, 768, 390 and 320.
