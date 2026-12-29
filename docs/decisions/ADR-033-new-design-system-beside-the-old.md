# ADR-033: The new design system sits beside the old one until every page is redesigned

**Status:** Proposed 2026-12-29, awaiting Arpan
**Date:** 2026-12-29
**Decided in:** [spec](../specs/2026-12-29-design-c-frontend.md)
**Implemented in:** the design C branch

## Context

Design C, *Dance Floor*, covers the home page, event page, all clubs, planner,
notifications and sign up. Arpan asked for those to be built and for undesigned
pages, such as the dashboard and profile, not to be touched. The two designs
disagree on nearly everything: white against midnight pages, pill against
12px buttons, Figtree against Outfit. They share components today, such as
`Button`, `EventCard` and `ClubCard`.

## Options considered

### A. Change the shared tokens and components in place

One system at every moment. Rejected: every undesigned page would change at
once, half dark and never reviewed, which is what Arpan ruled out.

### B. Theme each component with a prop or a dark variant

One set of components with two looks. Rejected: the layouts differ and not only
the colours, so each component would carry two versions of itself, and the old
one would be hard to remove later.

### C. A second set of tokens and components, used only by redesigned pages: chosen

New tokens (`night`, `haze`, `neon`) sit beside the old ones in `globals.css`,
building blocks live in `components/night/`, and page components are new files.
Data, contexts, adapters and API calls stay shared.

## Decision

Option C. A redesigned page uses only the new set; an undesigned page uses only
the old one. The header, tab bar, footer and sign up prompt are the exception:
they are new everywhere, because there can be only one.

## Consequences

- Undesigned pages look as they did, under a dark header.
- Until the last page moves, some things exist twice: `EventCard` and
  `EventPhotoCard`, `ClubFollowButton` and `FollowButton`.
- Each redesigned page must delete the old components it was the last to use, or
  the double set stays for good. [The README](../frontend/README.md) lists which
  pages are left.

## Revisit when

- The last page is redesigned: remove the old tokens and drop the `night` prefix.
- Three months pass with pages still waiting, at which point a quick recolour of
  the old pages may be worth more than waiting for each design.
