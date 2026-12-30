# The design C frontend

**Status:** draft · **Date:** 2026-12-29

Arpan asked for the plan and the build in one request and to review the result
on a Vercel preview, so the code is written against this draft. It is approved
by merging, not before.

**Changed 2026-12-29, after the first preview.** Arpan asked for one consistent
look on every page, declared once. The pages out of scope below keep their
layout and behaviour but no longer their old colours, fonts and buttons.

**Changed 2026-12-29.** My events, the profile and Settings are in scope: Arpan
asked for them once drawn. What they need from the backend is in
[its own list](../TODO/todo-profile-settings-backend.md).

## Goal

The pages designed in direction C, *Dance Floor*, are live in the frontend and
connected to the API that exists: home, event page, all clubs, AI planner,
notifications, Invite friends and the sign up prompt, on desktop and phone.

## Out of scope

- Pages with no design C version: the events list and search results, the club
  page, about and legal pages, my clubs, dashboards, admin,
  and every create or edit form. They keep their layout, in the new look.
- Backend code, contracts and migrations.
- Data the API does not have. See *Waiting on the backend*.

## Decisions taken

- Arpan: design C; the parts listed in the design brief; no change to
  the layout of undesigned pages or to the backend; components grouped by page, shared ones apart;
  a docs folder with the new guidelines and a component map.
- Arpan, after the first preview: one design system on every page, and the old
  one deleted
  ([ADR-033](../decisions/ADR-033-one-design-system-on-every-page.md),
  Proposed).
- Claude, easy to change: notifications are worked out from data the API already
  returns (upcoming plans, new events from followed clubs, pending invitations)
  until the backend sends real ones.
- Claude, easy to change: the *Personalised for you* row becomes a *For you* chip
  on the home page, because design C has no such row.

## Plan

Each step leaves the site working.

1. **Validate.** Walk through the frames as a student
   ([review](../frontend/ux-review.md)).
2. **Foundations.** Tokens, two fonts, and the small building blocks: button,
   chip, tile, dialog.
3. **Shared state.** One list of saved and going events, one list of
   notifications, and a sign-in prompt that finishes the action behind it.
4. **Shell.** Header, phone header, tab bar, account menu, search, footer.
5. **Pages.** Home, clubs, event, planner, notifications, sign up.
6. **Remove.** The old components nothing imports any more.
7. **Prove.** Unit tests, a production build with no backend, then every page in
   a browser against the real backend, at desktop and phone size.
8. **Hand over.** Guidelines, component map, branch pushed for a preview.

## Waiting on the backend

| Design element | Missing today | What the page does |
|---|---|---|
| Location section | address and directions fields | Hidden, as agreed for a plain place name |
| Good to know cards | the field | Hidden, optional by design |
| *Pay at the door* under the price | a price note | Shows *Entry* |
| Moved, posted and announcement notifications | any notification backend | Not shown |
| Read state across devices | the same | Kept in this browser |
| *Tech* clubs category | a migration | Not shown |

## Files expected to change

`frontend/app`, `frontend/public/night`,
`docs/frontend/`, this spec, ADR-033, and the pointers in `docs/README.md`,
`scripts/docs-map.json` and `rules/frontend.md`.

## Verification

- `npm run verify` in `frontend/`
- `node scripts/check-links.mjs`
- Every designed page in a browser at 1440 and 390 wide, signed in and out

## To update at wrap-up

STATUS, `product.md`, `tasks-completed.md`, the component map.
