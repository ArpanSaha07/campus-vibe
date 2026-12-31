# Frontend: how the site looks and is put together

**Code as of:** `39e0816` · 2026-12-31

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

Every page is built from its design C drawing since 2026-12-31
([spec](../specs/2026-12-31-remaining-design-c-pages.md)), but three that were
never drawn: `/dashboard`, `/account-closed` and `/unsubscribe`. They have the
same look and keep the layout they had.
