# Component map

**Code as of:** `2ee1bd2` plus the design C branch · 2026-12-29

Paths are under `frontend/app/`. Components marked ● are new or rewritten in the
new design; the others belong to pages that still have the old one.

## Where a component goes

1. Used by **one page**: that page's folder, such as `home/` or `event-page/`.
2. Used by **several pages** and about one thing: the folder of that thing,
   `event/` or `club/`.
3. A **building block** that knows nothing of events or clubs: `night/`.
4. On **every page**: `layout/`.

Example: *Save your spot* is on the home banner and the event page, so it is
`event/SpotButton`. The four fact tiles are only on the event page, so they are
`event-page/EventFacts`. If a second page needs them, move them to `event/`.

## The pages

```
layout/SiteShell                   every page except the planner
├── SiteHeader                     SearchBox · NotificationBell · AccountMenu
├── (the page)
├── SiteFooter                     desktop
└── TabBar                         phone · You opens AccountMenuItems in a Sheet

Home  (main)/page.tsx
├── home/HomeEvents                loads the events on the server
│   ├── HomeHero                   desktop · event/SpotButton
│   └── HomeFeed                   owns the chosen filter
│       ├── IntentTiles            phone
│       └── EventMosaic            event/EventPhotoCard
├── home/PlannerBanner             desktop
└── home/HomeClubs                 club/ClubTile

Event  (main)/events/[eventId]/page.tsx
├── event-page/EventHero           event/InviteButton · event/SaveHeart
├── EventFacts                     day, time, place, price
├── EventDetails · EventLocation · GoodToKnow · EventTags
├── EventActionsCard               desktop · event/SpotButton
├── OrganizerCard                  club/FollowButton
├── EventManageLink                only for people who run the club
├── MoreThatWeek                   event/EventPhotoCard
└── EventActionsBar                phone, fixed to the bottom

Clubs  (main)/clubs/page.tsx
├── clubs-page/ClubsHero
├── ClubDirectory                  owns the name filter and category
│   └── ClubSectionList            club/ClubTile · ClubManageLink
└── StartClubCard

Planner  (planner)/layout.tsx
├── planner/PlannerProvider        chats, usage and streaming
└── PlannerShell
    ├── ConversationSidebar        in the page on desktop, in ChatDrawer on a phone
    │   ├── ConversationRow
    │   └── MessageMeter
    └── PlannerChat                chooses what to show
        ├── PlannerEmptyState      a new chat
        ├── PlannerTitle
        ├── AssistantMessage       ActionLine · PickCard · TakeAllButton
        └── PlannerComposer

Notifications  (main)/notifications/page.tsx, and the bell's panel on desktop
└── notifications/NotificationsScreen
    └── NotificationList           NotificationItem · MarkAllRead

Sign up  over any page
└── auth-components/AuthModal      AuthTiles · SignInFlow
```

## Building blocks: `components/night/` ●

| Component | What it is |
|---|---|
| `NightPage` | The dark surface around a redesigned page |
| `NightButton` | Every button and button-like link. `nightButtonClasses` gives the look alone |
| `FilterChip`, `ChipRow` | One filter, and the row that scrolls on a phone and wraps on desktop |
| `SectionTitle` | A section heading with an optional link on the right |
| `InitialsTile` | A lit square with a logo or initials |
| `NightMessage` | Empty, missing and failed states |
| `Sheet` | A panel over the page: from the bottom on a phone, centred on desktop |
| `BackButton` | Goes back, or to a given page when there is no history |

## Shell: `components/layout/` ●

| File | What it is |
|---|---|
| `SiteShell` | Header, page, footer and tab bar, in order |
| `SiteHeader` | The top bar, both sizes |
| `TabBar` | Home, Events, the disco ball, Clubs, You |
| `SearchBox` | The search field with suggestions |
| `AccountMenu`, `AccountMenuItems` | The avatar panel, and its contents shared with the You sheet |
| `SiteFooter`, `footer-links.ts` | The footer, and its links shared with the You sheet |
| `routes.ts` | Which pages bring their own top or bottom bar on a phone |
| `useAccountLinks.ts` | Which personal links this person gets |

## Shared by pages

| Component | What it is | Used by |
|---|---|---|
| ● `event/EventPhotoCard` | An event as a photo card, in three sizes | Home, event |
| ● `event/SaveHeart` | The heart | Event cards, event page |
| ● `event/SpotButton` | Save your spot, You're going, full, over | Home banner, event page |
| ● `event/InviteButton` | The labelled button, and `InviteIconButton` for cards | Event page, event cards |
| ● `event/InvitePanel` | WhatsApp, Instagram and Copy link | Both of the above |
| ● `event/BrandIcons` | The two brand marks | `InvitePanel` |
| ● `club/ClubTile` | A club to follow | Home, clubs |
| ● `club/FollowButton` | Follow, Following | Club tiles, event page, planner |
| `event/EventPoster` | An Instagram poster shown whole | Event page, old event cards |
| `ui/Toast` | A short message after a failure | Everywhere |

## Page components ●

| Folder | Components |
|---|---|
| `home/` | `HomeEvents` server data · `HomeHero` banner · `HomeFeed` filters and list · `IntentTiles` phone tiles · `EventMosaic` the grid · `PlannerBanner` · `HomeClubs` |
| `event-page/` | `EventHero` · `EventFacts` · `EventDetails` · `EventLocation` hidden until events have an address · `GoodToKnow` hidden until events have notes · `EventTags` · `EventActions` card and bar · `OrganizerCard` · `EventManageLink` · `MoreThatWeek` |
| `clubs-page/` | `ClubsHero` · `ClubDirectory` · `ClubSectionList` · `ClubManageLink` · `StartClubCard` |
| `planner/` | `PlannerProvider` · `PlannerShell` · `ChatDrawer` · `ConversationSidebar` · `ConversationRow` · `MessageMeter` · `PlannerChat` · `PlannerEmptyState` · `PlannerTitle` · `AssistantMessage` · `PickCard` · `TakeAllButton` · `ActionLine` · `PlannerComposer` |
| `notifications/` | `NotificationBell` · `NotificationsScreen` · `NotificationList` · `NotificationItem` · `MarkAllRead` |
| `auth-components/` | `AuthModal` the prompt · `AuthTiles` its row of tiles · `SignInFlow` Google or an emailed code · `AuthTextField` · `AuthDivider` · `GoogleAuthButton` · `GoogleProvider` · `AuthModalUrlTrigger` opens the prompt from a link |

## Behaviour without a look

| Hook, in `hooks/` | What it does |
|---|---|
| `useSignedInAction` | Runs an action, after signing up if needed |
| `useEventFlag` | One event's heart or spot: is it on, and a toggle |
| `useClubFollow` | One club's follow: is it on, and a toggle |
| `useCanManageClub` | Whether to show an edit link |
| `useDialog` | Focus, Escape and scroll lock for anything modal |
| `usePopover` | Closes a small panel on Escape or a press outside |

| File, in `lib/` | What it holds |
|---|---|
| `my-events-context.tsx` | Which events are saved or going, once for the whole app |
| `followed-clubs-context.tsx` | Which clubs are followed, the same way |
| `notifications-context.tsx`, `notifications.ts` | The notifications, worked out from existing data until the backend sends its own |
| `event-filters.ts` | What each home filter means |
| `club-directory.ts` | Grouping and filtering the clubs page |
| `event-text.ts`, `event-zone.ts` | How dates, places and titles are printed |
| `hues.ts` | The four tile colours and club initials |
| `planner.ts` | Starters, follow-ups and limits |

## Old design, still in use

These wait for their page to be redesigned. Do not use them on a new page.

| Folder | For |
|---|---|
| `event/`: `EventCard`, `EventGrid`, `EventLikeButton`, `EventShareButton`, `AddToCalendarLink`, `CreateEventForm`, `EventFormatPicker` | Events list, club page, my events, create event |
| `club/`: `ClubCard`, `ClubLogo`, `ClubFollowButton`, `ClubSocialLinks`, `ClubEventTabs`, `ClubEventTabButtons`, `ManageClubPill`, `CreateClubForm`, `ClubFormErrorBoundary` | Club page, my clubs, create club |
| `manage/`, `admin/`, `profile/`, `my-events/`, `my-clubs/`, `legal/`, `ui/` | Dashboards, admin, profile, my events, my clubs, legal pages and every form |
