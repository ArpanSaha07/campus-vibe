# Design guidelines: Dance Floor

**Code as of:** `2ee1bd2` plus the design C branch · 2026-12-29

Binding on the redesigned pages listed in [the README](README.md). Every other
page follows [the older guidelines](../design-guidelines.md) until it is
redesigned.

**The idea.** CampusVibe at night. The page is a dark room, event photos are the
light in it, and the things you can act on are lit floor tiles in four colours.
The motto is *Find your vibe*.

## Five rules

1. **One pink button per view.** Pink is the main action. If two things look
   main, one of them should be ghost or white.
2. **Text on a lit colour is midnight, never white.** White on pink is 3.1:1 and
   fails; midnight on pink is 6.1:1.
3. **Photos carry the page.** A title sits on the photo, over a fade, not in a
   box under it.
4. **Unbounded is for names and headings.** Everything else is Outfit.
5. **Say what happens.** *Save your spot*, not *RSVP*. *Sign up to follow Hack
   Club*, not *Authentication required*.

## Colour

Tokens are in [`globals.css`](../../frontend/app/globals.css). Use the class, not the hex.

### Night: surfaces, darkest first

| Class | Hex | Use |
|---|---|---|
| `night-950` | `#0E0524` | Footer, tab bar, the bar at the foot of an event |
| `night-900` | `#160A33` | The page. Also the text on every lit colour |
| `night-800` | `#24124F` | Cards, panels, sheets |
| `night-700` | `#2A1757` | Chips and fields at rest |
| `night-600` | `#3A2270` | Hover, the chosen row, ghost buttons |
| `night-500` | `#4B3189` | Hairlines, hover on a ghost button |

### Haze: text on night

White for what matters, `haze-100` for reading text, `haze-200` for secondary
text, `haze-300` for a tab at rest. All pass 4.5:1 on every night surface up to `night-600`.

### Neon: the lights

| Class | Hex | Means |
|---|---|---|
| `neon-pink` | `#FF4F9A` | The main action, saving, something new |
| `neon-yellow` | `#FFD84A` | Where you are and what is chosen; dates over photos |
| `neon-lavender` | `#B392FF` | The brand, the planner, Following, focus rings |
| `neon-cyan` | `#35D6F0` | The fourth tile colour; no meaning of its own |
| `neon-green` | `#3EDB7B` | Done |
| `neon-red` | `#FFA3A3` | Something failed. Text only |

For a **filled tile** use `lit-yellow`, `lit-pink`, `lit-cyan`, `lit-lavender`:
the same colours with a glow in the middle. A club or chat with no picture gets
its colour from its name through `hueFor`, so it is the same everywhere.

## Type

| Class | Face | Use |
|---|---|---|
| `font-neon` | Unbounded, 700 or 900 | Page titles, section titles, event names, tile values |
| `font-outfit` (already on `.night`) | Outfit, 400 to 700 | Everything else |

Unbounded is about half as wide again as most faces. **Always size an event
title with `titleSize`**, which steps down as it gets longer:

```tsx
<h1 className={`font-neon ${titleSize(event.title, "text-[68px]", "text-5xl", "text-4xl")}`}>
```

*Neon Frost* prints at 68px; *Building AI voice agents: a hands-on workshop*
prints at 36px and still fits three lines.

Smallest text is 15px, apart from tab labels and counts. No capitals for effect,
and no letter spacing.

## Shape and space

- **Corners:** 18px for cards and panels, 14px for rows, 10 to 12px for buttons,
  chips and tiles. Only the header's search field, the planner link and avatars
  are fully round.
- **Floor tiles** sit 6 to 8px apart, so they read as one floor.
- **Width:** content grows to 1440px, with 16px gutters on a phone and 48px from `lg`.
- **One breakpoint matters: `lg`, 1024px.** Below it is the phone layout, with
  the tab bar. Design at 390 and 1440, then check 320, 768 and 1024.
- **No shadows** on cards. Panels that float use `shadow-panel`.

## Components to reach for

| Need | Use | Example |
|---|---|---|
| A button or a link that looks like one | `NightButton` | `<NightButton href="/clubs">Find clubs to follow</NightButton>` |
| A filter | `FilterChip` in a `ChipRow` | *Tonight*, *Weekend* |
| Something for a club without a logo | `InitialsTile` | Outing Club becomes *OC* |
| Nothing to show, or a failure | `NightMessage` | Always with a way forward |
| A panel over the page | `Sheet` | Bottom sheet on a phone, centred card on desktop |
| An action that needs an account | `useSignedInAction` | See below |

Button tones: `pink` main · `white` the same weight beside a pink one or on a
colour · `ghost` secondary · `outline` a link out, such as Google Calendar ·
`midnight` on a lit surface · `yellow` a choice that is on, such as *You're going*.

## Behaviour

- **Browsing never asks for an account.** Only an action does, the prompt names
  the action, and the action finishes by itself after signing in:

  ```tsx
  runSignedIn(`Sign up to follow ${name}`, () => follow(clubId));
  ```

- **Answer at once.** Hearts, spots and follows change on tap and go back, with
  a message, if the server refuses.
- **Nothing moves by itself.** The home banner changes only when a tile is
  picked. Sheets slide in for 200ms, and not at all under reduced motion.
- **Never an empty screen.** Say what is missing and offer the next step:
  *Nothing left tonight.* with *Show this week*.

## Words

- Short, plain and friendly: *Not sure what to do?*, *Bring your friends*.
- Times are Montreal's, printed `Fri Jan 15, 10 PM`, through
  [`event-text.ts`](../../frontend/app/lib/event-text.ts).
- A button says what it does, and says it again when done: *Save your spot*,
  then *You're going*.
- Errors say what to do next: *That did not go through. Check your connection
  and try again.*

## Accessibility

- Touch targets are at least 44px.
- Focus is always visible, as a lavender ring.
- The whole event card is one link, with its buttons above that link, never
  inside it.
- Icon buttons have a name that says which event or club they act on.
- State is never colour alone: a chosen chip has `aria-pressed`, a saved heart is
  filled.

## Before you call a page done

- [ ] 1440, 1024, 768, 390 and 320 wide, with no sideways scrolling
- [ ] Signed in and signed out
- [ ] A long title, no photo, and an empty list
- [ ] Keyboard only: reach it, use it, close it with Escape
- [ ] One pink button in view
