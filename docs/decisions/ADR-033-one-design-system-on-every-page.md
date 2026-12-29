# ADR-033: One design system on every page, declared once

**Status:** Proposed 2026-12-29, awaiting Arpan
**Date:** 2026-12-29
**Decided in:** [spec](../specs/2026-12-29-design-c-frontend.md)
**Implemented in:** the design C branch

## Context

Design C, *Dance Floor*, covers the home page, event page, all clubs, planner,
notifications and sign up. The other pages have no design yet, and Arpan first
asked for them not to be touched, so the first draft of this decision kept the
old tokens and components beside the new ones.

On the preview that read as a fault: a click from the home page to Events went
from midnight to white, with other fonts and buttons. Arpan asked the same day
for one consistent set, declared once and used everywhere, even where that
changes a page with no design yet.

## Options considered

### A. Keep both sets until each page is redesigned

The first draft. Rejected by Arpan after seeing the preview: the site looks like
two sites, and each shared element exists twice.

### B. One set of components with a light and a dark theme

Rejected: it keeps two looks, and every component carries both.

### C. Move every page onto the new set and delete the old one: chosen

Colours, fonts, corners and shadows live in one `@theme` block in `globals.css`;
basic elements live in `components/ui/`. Pages with no design keep their layout
and behaviour and change only their look.

## Decision

Option C. A new value is declared in `globals.css` before it is used.
`frontend/app/__tests__/design-system.test.ts` fails on a stock Tailwind colour,
a raw hex in a class, an undeclared colour or a third font.

## Consequences

- A colour or a button changes in one place, for the whole site.
- The *ticket stock* guide, its colours and its three fonts are gone, and with
  them the *Almost full* and *Promoted* badges of the old event card, which
  design C does not have.
- Pages with no design are consistent but not designed: their layouts are still
  the old ones.

## Revisit when

- A light theme is wanted.
- A page needs something the set does not have: add it to the set, not the page.
