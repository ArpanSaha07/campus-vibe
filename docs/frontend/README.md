# Frontend: how the site looks and is put together

**Code as of:** `1f9b816` plus the design C branch · 2026-12-29

| Read | For |
|---|---|
| [`design-guidelines.md`](design-guidelines.md) | The one set of colours, type, buttons, wording and layout, with examples |
| [`component-map.md`](component-map.md) | Every component: what it is, where it lives, who uses it, and where a new one goes |
| [`ux-review.md`](ux-review.md) | The check that students can find things, done before the build, and what is left to decide |
| [the spec](../specs/2026-12-29-design-c-frontend.md) | What the build covers, and what waits on the backend |

## One look, declared once

Every page uses the same set since 2026-12-29
([ADR-033](../decisions/ADR-033-one-design-system-on-every-page.md)):

| Layer | Where |
|---|---|
| Colours, fonts, corners, shadows | the `@theme` block in [`globals.css`](../../frontend/app/globals.css) |
| Buttons, fields, headings, chips, page widths | [`components/ui/`](component-map.md#building-blocks-componentsui) |
| The check that nothing else creeps in | [`design-system.test.ts`](../../frontend/app/__tests__/design-system.test.ts) |

Home, the event page, all clubs, the planner, notifications, sign up, terms,
privacy, the 404 page, my events, the profile and Settings were drawn in design C. Every other page has the same look but keeps the layout it
had, until it is drawn too: events list and search, club page, my
clubs, dashboards, admin, every form and about.
