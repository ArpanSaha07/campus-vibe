---
description: Next.js app code — the binding design guidelines, the apiFetch boundary, and the build traps
paths:
  - "frontend/app/**"
  - "frontend/*.ts"
  - "frontend/*.mjs"
  - "frontend/*.json"
---

# Frontend

- **Public event links use `eventPath(event)`, not the numeric id.** Numeric
  page URLs permanently redirect; API writes and management routes still use
  ids. A pre-upgrade cached DTO may fall back to the numeric redirect until
  its cache expires. Reopen ADR-037 for editable vanity URLs.

- **This is not the Next.js in your training data.** Read
  `node_modules/next/dist/docs/` before relying on a remembered API shape;
  `frontend/AGENTS.md` says the same thing and is the local authority.
- **One design system, declared once** (ADR-033, Proposed). Colours, fonts,
  corners and shadows come from `@theme` in `globals.css`, basic elements from
  `components/ui/`. No stock Tailwind colour, raw hex or hand-made button:
  `design-system.test.ts` fails on them.
  [The guidelines](../../docs/frontend/design-guidelines.md) are binding on all
  UI work; for a brand-new surface, use `/frontend-design` on top, never
  instead. Update the [component map](../../docs/frontend/component-map.md) when
  you add, move or delete a component.
- **Every backend call goes through `apiFetch`** (`app/lib/api.tsx`). The three
  data paths, the cache tags and the error-status mapping are in
  [`api-and-caching.md`](../../docs/architecture/api-and-caching.md). **Per-user
  data must never enter Next's data cache.** A body read as it streams goes
  through `apiFetchResponse`, its sibling, never a bare `fetch` or
  `EventSource`, which cannot send the token
  ([`ai-planner.md`](../../docs/architecture/ai-planner.md)).
- **A cached answer that depends on the clock is checked again when drawn.** The
  cache can serve a list from hours ago, so ended events stayed up until
  `listUpcomingEvents` dropped them itself. (BUG-086)
- **`npm run verify` before claiming green, and the production build must pass
  with the backend down.** A page that fetches at build time turns a dev machine
  that happens to have the backend running into a green build that fails in CI.
  (BUG-027)
- **`NEXT_PUBLIC_*` values are baked in at Docker build time**, not read at
  runtime — an empty one at build time stays empty forever. (BUG-004)
- **`ProtectedRoute` is a convenience, not a boundary.** It runs in the browser;
  authorise on the server. (BUG-003)
- **The access token lives in memory, in `lib/session.ts`, and nowhere else.**
  Never write it, or any credential, to `localStorage`. A Server Component
  cannot know who is signed in; needing that reopens ADR-032.
- **Reuse before adding** — `components/ui/`, `ClubEventTabButtons`, `ProtectedRoute`.
- **CSP headers are enforced** (`next.config.ts`). Inline scripts break them,
  and `unsafe-eval` is allowed in development only.
- **Never hand `next/image` a value that is not a root-relative path or an
  absolute http(s) URL.** It throws `Failed to construct 'URL': Invalid URL`
  *during render*, which no `onError` can catch, so one bad row takes the whole
  page down. Uploaded media arrives as an S3 object key and must go through
  `adapters.ts`, which maps it to `/media/...`. (BUG-040) **Event photos too**,
  through `eventImageUrls` — they reached `next/image` raw until 2026-09-12. A
  new place that reads `api.images` directly instead of the adapted
  `EventInstance` reopens that crash. (BUG-042)
- **Event dates and times go through `lib/event-zone.ts`, never a bare
  `toLocale*String` or `new Date(value)` on a form value.** Every event is in
  Montreal's zone and shows no zone label (Arpan, 2026-09-16). A bare call
  formats in the process zone, which is UTC on the server: the event page read
  `7:00 PM UTC` for an event at 3 PM. The form reads and writes
  `datetime-local` values in that zone through `toEventInputValue` and
  `fromEventInputValue`, whatever the browser's zone. Past, ongoing and ended
  compare instants through `lib/event-time.ts`. The My events day grouping and
  date filter still use the browser's local day. (BUG-058, ADR-020)
- **A `remotePatterns` entry written as `new URL(...)` forbids query strings.**
  The literal carries no search, which Next reads as `search: ''`, so a `src`
  with one answers **400** — and the error names the *hostname*
  (`hostname "images.unsplash.com" is not configured`), which is the only part
  that is fine. Use the object form and omit `search` unless you mean to pin it.
  The seeded club photos are `?w=400` and `?w=400&q=80`, so an exact `search`
  would not have worked either. This is the remote twin of the `localPatterns`
  rule below — same default, other side of the boundary. (BUG-060)
- **A page in the `(main)` layout needs `w-full` as well as `max-w-* mx-auto`.**
  That layout is a flex column, and a flex item with auto cross-axis margins is
  **not** stretched — it shrink-to-fits, so the max width never applies and the
  page collapses to whatever its text needs. It bit the event page once
  (`events/[eventId]/page.tsx:134` carries the note) and the club page again on
  2026-09-16, where a nested container had been supplying the width until it was
  removed. A page that suddenly renders in a narrow centred column is this;
  `ui/Page` already does it.
- **`next/image` needs a `remotePatterns` entry for any absolute host**, and
  Next 16 refuses outright to optimize an upstream image on a private IP — which
  local development always is. Same-origin paths behind the `/media/**` rewrite
  avoid both, and avoid the hydration mismatch that emitting a per-side absolute
  URL would cause. (BUG-040)
- **`apiFetch` must not set `Content-Type` for a `FormData` body** — the header
  carries the multipart boundary and only the browser knows it. Set it and every
  `@RequestPart` arrives missing.
- **Never call a success callback inside the `try` that wraps the write.**
  Navigation, a context refresh and `revalidateTag` all run *after* the write
  succeeded, so a throw there is caught by the write's own `catch` and the form
  tells the user nothing was saved when it was. Call it past the
  `try/finally`, through a ref, behind `typeof cb === 'function'`. (BUG-045)
- **Then `await` it, in a `catch` of its own.** Moving it out is only half the
  fix: these callbacks are `async`, so calling one without awaiting drops the
  promise and a rejection becomes an unhandled rejection — the form has already
  blanked itself and says nothing at all. Report it as its own outcome, which
  is not the write failing: the row exists and the caller owns it. (BUG-047)
- **`ApiError.message` is the raw response body**, so rendering it shows the
  user a line of JSON. Go through `parseApiError` (`app/lib/auth-errors.ts`).
  (BUG-045)
- **An unreachable server is not a sign-out.** A 5xx or a failed connection says
  nothing about the session, and treating it as an answer signed people out
  during every deploy. `lib/session.ts` retries for 45 seconds with the state
  still `loading`, or `ProtectedRoute` sends them home. (BUG-072)
- **A form that validates in JS needs `noValidate` on the `<form>`.** Without
  it a control with an invalid `type=email` or `type=url` value makes the
  browser block submission and show its own bubble — the submit handler never
  runs, so the validator never runs and its message beside the field is never
  written. `FormField` already refuses to set `required` for this reason
  (`FormField.tsx:60-63`); the attribute one level up was missed. (BUG-049)
- **A stale Turbopack dev bundle lies about the source.** It reported `Module
  not found` for a file present on disk and in `HEAD`, and `onSuccess is not a
  function` for a hook whose signature had changed — both while `npx tsc
  --noEmit` and `npm run build` were clean. If an error contradicts the file in
  front of you, restart `campusvibe-frontend` before debugging it. (BUG-045)
- **A media URL changes when its image does — through the last path segment,
  never `?v=`.** `adapters.ts` ends every `/media/...` URL in
  `mediaVersion(key)`, because URLs name a position and the image response is
  cached for five minutes, so a reorder or a removed photo kept showing the old
  image. `next/image` throws during render on a local `src` with a query string
  unless `images.localPatterns` names it, so `?v=` answered 500 on every page
  with an uploaded image. A new media route needs its versioned rewrite in
  `next.config.ts` as well. (BUG-056, ADR-016)
- **Every DTO carrying a stored key goes through an adapter, not only
  `ClubDTO`.** `ManagedClubDTO.logo` is the same S3 key, and the managed-club
  reads returned it raw, so the logo tile refused it and an uploaded logo never
  showed in the dashboard. `toManagedClub` maps it. (BUG-055)
- **Never reach into a third-party widget’s DOM.** `GoogleAuthButton` rendered
  Google’s real button into a hidden box and forwarded clicks to it by finding
  `div[role=button]` and calling `.click()`. GIS changed the shape to a
  cross-origin iframe, which nothing in a page can click into, and every click
  answered *not ready yet* while the script, the client id, the origin and the
  CSP were all fine. **That shape is not a contract and varies by context**, not
  just by browser: the same Chrome painted light-DOM markup on `localhost` and
  an iframe in production within the same minute, which is why development never
  saw it. Whatever the widget paints **is** the control — style it through the
  options its API exposes and touch nothing inside it. GIS also reports nothing
  when it paints nothing, so an empty container is watched and reported rather
  than left blank. (BUG-057, ADR-018)
- **`opacity-0 group-hover:opacity-100` hides a control on every touch device
  for good.** Tailwind v4 wraps `hover:` and `group-hover:` in
  `@media (hover: hover)`, which a phone never matches, and the invisible
  control is still tappable. Show by default and hide only where hovering is
  possible: `opacity-100 [@media(hover:hover)]:opacity-0 group-hover:opacity-100
  focus-within:opacity-100`. Never key it on a width
  breakpoint or the user agent: a wide tablet cannot hover either. (BUG-062)
- **`next/font` variables go on `<html>`, not `<body>`.** `@theme` is resolved
  on `<html>`, so a font token whose variable is set lower comes out empty and
  the text silently falls back to the system font. (BUG-075)
- **A page that sets `openGraph` builds it with `linkPreview()`**
  (`app/lib/link-preview.ts`). Next replaces the layout's `openGraph` whole, so
  a hand-made one drops the image, and chat apps then pick any picture on the
  page. (BUG-079)
- **`toEventInstance` never returns an event without a picture**: it puts in
  `FALLBACK_EVENT_IMAGE`, so `images.length > 0` is always true. Compare with
  the fallback to ask whether a club added a photo, as `heroEvents` does.

- **An event edit must send `placeId` back, and typing another place must clear
  it.** The PUT is a full replacement, so leaving it out drops the exact map link,
  and a stale one sends people to the old place. (ADR-040)
- **Use user-event paste for long submission fixtures when keystrokes are not
  the behavior under test.** The live club preview redraws per input; typing
  fixture paragraphs exceeded the default timeout and leaked unfinished input
  work into later tests. Keep the assertions and timeout intact. (BUG-077)
