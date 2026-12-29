# Frontend: the design C pages

**Code as of:** `2ee1bd2` plus the design C branch · 2026-12-29

| Read | For |
|---|---|
| [`design-guidelines.md`](design-guidelines.md) | Colours, type, buttons, wording and layout of the new design, with examples |
| [`component-map.md`](component-map.md) | Every component: what it is, where it lives, who uses it, and where a new one goes |
| [`ux-review.md`](ux-review.md) | The check that students can find things, done before the build, and what is left to decide |
| [the spec](../specs/2026-12-29-design-c-frontend.md) | What the build covers, and what waits on the backend |

## Two designs at once

Some pages have the new design and some do not yet
([ADR-033](../decisions/ADR-033-new-design-system-beside-the-old.md)).

| New design | Old design, under the new header and tab bar |
|---|---|
| Home, event page, all clubs, AI planner, notifications, sign up | Events list and search results, club page, my events, my clubs, profile and settings, club dashboard, create event, invitations, admin, about, terms, privacy |

Pages in the right-hand column still follow
[`../design-guidelines.md`](../design-guidelines.md). When one is redesigned,
move it to the left-hand column here, and delete the old components nothing
imports any more.
