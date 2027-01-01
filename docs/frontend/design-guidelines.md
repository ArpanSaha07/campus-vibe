# Design guidelines: Dance Floor

**Code as of:** `39e0816` · 2026-12-31

Binding on every page. There is one look, and no second one to choose.

**The idea.** CampusVibe at night. The page is a dark room, event photos are the
light in it, and the things you can act on are lit floor tiles in four colours.
The motto is *Find your vibe*. The home page asks *What's your vibe?* in a week
with no events.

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

## Declare it once, then use it

Every colour, font, corner and shadow is declared in the `@theme` block of
[`globals.css`](../../frontend/app/globals.css), and every basic element is a
component in `components/ui/`. A page only uses them.

```tsx
// Yes: a declared colour and the shared button
<div className="rounded-card bg-night-800 p-6">
  <Button href="/events">See all events</Button>
</div>

// No: a raw colour, a stock Tailwind colour, a hand-made button
<div className="rounded-[18px] bg-[#24124F]">
  <a className="rounded-full bg-violet-600 px-4 py-2">See all events</a>
</div>
```

To change a colour everywhere, change it in `globals.css`. To add one, add it
there first and to the table below.
[`design-system.test.ts`](../../frontend/app/__tests__/design-system.test.ts)
fails on a stock colour, a raw hex in a class, an undeclared colour or a third
font.

## Colour

### Night: surfaces, darkest first

| Class | Hex | Use |
|---|---|---|
| `night-950` | `#0E0524` | Footer, tab bar, the bar at the foot of an event |
| `night-900` | `#160A33` | The page. Also the text on every lit colour |
| `night-800` | `#24124F` | Cards, panels, sheets |
| `night-700` | `#2A1757` | Chips and fields at rest |
| `night-600` | `#3A2270` | Hover, the chosen row, ghost buttons |
| `night-500` | `#4B3189` | Hairlines, hover on a ghost button |
| `night-400` | `#8E78C9` | The outline of a field, so it can be seen |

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

`neon-yellow-bright`, `neon-pink-bright` and `neon-lavender-bright` are the
hover of a filled button and nothing else.

For a **filled tile** use `lit-yellow`, `lit-pink`, `lit-cyan`, `lit-lavender`:
the same colours with a glow in the middle. A club or chat with no picture gets
its colour from its name through `hueFor`, so it is the same everywhere.

## Type

| Class | Face | Use |
|---|---|---|
| `font-display` | Unbounded, 700 or 900 | Page titles, section titles, event names, tile values |
| `font-sans`, already on every page | Outfit, 400 to 700 | Everything else |

Unbounded is about half as wide again as most faces. **Always size an event
title with `titleSize`**, which steps down as it gets longer:

```tsx
<h1 className={`font-display ${titleSize(event.title, "text-[68px]", "text-5xl", "text-4xl")}`}>
```

*Neon Frost* prints at 68px; *Building AI voice agents: a hands-on workshop*
prints at 36px and still fits three lines.

Smallest text is `text-sm`, which is 15px here, apart from tab labels, counts and the events in a phone's month grid. No capitals for effect,
and no letter spacing.

## Shape and space

- **Corners:** `rounded-card` 18px for cards and panels, `rounded-row` 14px for
  rows, `rounded-control` 10px for buttons, chips and tiles, 12px on the largest. Only the header's search field, the planner link and avatars
  are fully round.
- **Floor tiles** sit 6 to 8px apart, so they read as one floor.
- **Width:** `<Page>` sets it. Content grows to 1440px, with 16px gutters on a
  phone and 48px from `lg`; `width="reading"` is for forms and long text.
- **One breakpoint matters: `lg`, 1024px.** Below it is the phone layout, with
  the tab bar. Design at 390 and 1440, then check 320, 768 and 1024.
- **No shadows** on cards. Panels that float use `shadow-panel`.

## Components to reach for

| Need | Use | Example |
|---|---|---|
| The page itself, its title and the way back | `Page`, `PageTitle`, `BackLink` | `<PageTitle intro="Clubs you follow">My clubs</PageTitle>` |
| A section heading | `SectionTitle` | With `moreHref` for a link on the right |
| A side menu on a settings page | `SideNav` | A row that scrolls on a phone |
| A field, list, text area or tick box | `FormField` with `inputClasses`, `selectClasses`, `textareaClasses`, `checkClasses` | Label, field, and the error under it |
| A plain fact | `Chip` | *Owner*, *Free* |
| A number on a dashboard | `StatTile` | |
| An on or off setting | `Toggle` | |
| A button or a link that looks like one | `Button` | `<Button href="/clubs">Find clubs to follow</Button>` |
| A filter | `FilterChip` in a `ChipRow` | *Tonight*, *Weekend* |
| Something for a club without a logo | `InitialsTile` | Outing Club becomes *OC* |
| Nothing to show, or a failure | `EmptyState` | Always with a way forward |
| A panel over the page | `Sheet` | Bottom sheet on a phone, centred card on desktop |
| An action that needs an account | `useSignedInAction` | See below |

Button tones: `pink` main · `white` the same weight beside a pink one or on a
colour · `ghost` secondary · `outline` a link out, such as Google Calendar ·
`midnight` on a lit surface · `yellow` a choice that is on, such as *You're going* ·
`lavender` the brand, such as the planner · `danger` removes something for good.
For something that must look like a button and is not one, use `buttonClasses`.

## Fields: one border, never two

A field has a single border. Clicking it lights that same border in lavender,
2px thick. There is never a second line around it, and nothing moves.

| State | Border |
|---|---|
| At rest | One quiet line |
| Clicked or reached by keyboard | The same line, lavender and 2px |
| With an error | The same line, red |

`globals.css` does this for every `input`, `select` and `textarea`, so a form
writes no focus style of its own; `design-system.test.ts` fails if one does.
When the edge belongs to a box around the input, such as a search box with an
icon, the box gets `field-shell` and the input gets `focus-ring-inherit`:

```tsx
<label className="field-shell flex rounded-full bg-night-700 px-5">
  <Search aria-hidden="true" />
  <input className="focus-ring-inherit bg-transparent" />
</label>
```

## Logo

The site logo is `frontend/public/campus-vibe-logo-lavender-pop.webp`: lavender
`#B392FF` letters, a midnight violet `#24104F` border and a hot pink `#FF4F9A`
edge. Do not recolour it, drop its border or thin its lettering.
`campus-vibe-logo.png` beside it is the previous logo, kept as the fallback
picture for events.

`frontend/public/link-preview.png` is the logo on `night-900`, 1200 by 630. Chat
apps show it when someone shares a link to the site. An event or a club with a
photo shows that photo instead. A new logo needs a new one.

## Behaviour

- **Browsing never asks for an account.** Only an action does, the prompt names
  the action, and the action finishes by itself after signing in:

  ```tsx
  runSignedIn(`Sign up to follow ${name}`, () => follow(clubId));
  ```

- **Answer at once.** Hearts, spots and follows change on tap and go back, with
  a message, if the server refuses.
- **Nothing moves by itself, except the loading animation, the home banner,
  three disco balls and the light round the *Plan with AI* pill.** The
  banner shows at most three events and changes every 5 seconds, by swipe, by mouse drag or by its dots. It waits while someone points
  at it, drags it or uses the keyboard in it, and does not start by itself under
  reduced motion.
  Use `home/Slideshow` rather than a second one. The balls on the home
  planner card, in the phone tab bar and on the 404 page turn slowly, once in 15
  seconds, and stand still under reduced motion. Every other ball is still. All
  of them are `ui/DiscoBall`; add `spinning` to make one turn.
  The light laps the pill in the desktop header once in 4 seconds, and is not
  there under reduced motion or on the planner itself.
  Sheets slide in for 200ms, and not at all under reduced motion.
- **The loading animation plays at most once a day in each browser** (Arpan,
  2026-12-29), never on a refresh. The logo writes itself from the C to the e in
  0.9s, holds for 0.2s, and moves to its place in the header in 0.8s. The page
  loads behind it, and a tap, a key or a scroll skips it. Under reduced motion
  the finished logo shows briefly and fades. It is `layout/LogoIntro`, and the
  writing is `public/logo-intro.svg`: a new logo needs a new drawing.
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
- Focus is always visible: a lavender ring around a button or a link, and a lit
  border on a field.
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
