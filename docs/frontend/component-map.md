# Component map

**Code as of:** `1f9b816` plus the design C branch · 2026-12-29

Paths are under `frontend/app/`.

## Where a component goes

1. Used by **one page**: that page's folder, such as `home/` or `event-page/`.
2. Used by **several pages** and about one thing: the folder of that thing,
   `event/` or `club/`.
3. A **building block** that knows nothing of events or clubs: `ui/`.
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
├── home/HomeFilterProvider        owns the chosen filter
│   ├── IntentTiles                phone · shown before the events, and without them
│   └── HomeEvents                 loads the events on the server
│       ├── HomeHero               desktop · home/Slideshow · event/SpotButton
│       └── HomeFeed               the filters and the list
│           └── EventMosaic        event/EventPhotoCard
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

Events  (main)/events/page.tsx     list and search
└── event/EventGrid                event/EventPhotoCard

Club  (main)/clubs/[clubId]/page.tsx
├── club-page/ClubHero             ClubCover · ShareClubButton · club/FollowButton
├── ClubSocialLinks
├── club/ClubEventTabs             ClubEventTabButtons · event/EventPhotoCard, EventRow, EventGrid
├── club-page/ClubPhotos           every photo but the first, which is the cover
└── club-page/MoreClubs            club/ClubTile, same category

Start a club page  (protected)/create-club/page.tsx, then create-club/sent
└── club/CreateClubForm            ClubPreview · LogoField, PhotosField · InterestPicker

My events  (protected)/my-events/page.tsx
├── ui/ScreenTitle                 my-events/EventDateFilter
├── club/ClubEventTabButtons       Going, Saved, Past
├── MyEventsList                   days
│   ├── NextEventCard              Going only: the next one, as a banner
│   └── event/EventRow             AddToCalendarLink · SaveHeart · InviteIconButton
└── EmptyFloor

Profile  (protected)/profile/page.tsx
├── ProfileHeader                  InitialsTile · Chip (studies) · ProfileSocialLinks
├── VibeTiles                      My vibe: interests as a lit floor
├── event/EventPhotoCard, or event/EventRow on a phone
└── ProfileClubs

Settings  (protected)/profile/edit/    a phone starts at profile/settings/, the list
├── SettingsNav                    ui/SideNav, desktop only. A phone has settings/ instead
└── SettingsPanel                  one section: title, form, SaveChangesBar

My clubs, dashboard, club dashboards, forms  (protected)/
└── ui/Page                        PageTitle · SideNav · FormField · StatTile

Terms, privacy  (main)/terms-of-service, (main)/privacy-policy
└── legal/LegalSections            LegalPage · LegalContents · Section

Account closed  (main)/account-closed

Unsubscribe  (main)/unsubscribe, from the link in an email
└── unsubscribe/Unsubscribe

Page not found  not-found.tsx      ui/DiscoBall, turning

Sign up  over any page
└── auth-components/AuthModal      AuthTiles · SignInFlow
```

## Building blocks: `components/ui/`

| Component | What it is |
|---|---|
| `Page` | The width and spacing of a page: `site`, `reading` or `bleed` |
| `ScreenTitle` | The `h1` of a personal page. On a phone it is a bar with a back arrow |
| `PageTitle` | The one `h1` of a page, with an optional line under it |
| `SectionTitle` | A section heading, two sizes, with an optional link on the right |
| `BackLink`, `BackButton` | To a named page, or back to where you came from |
| `Button` | Every button and button-like link. `buttonClasses` gives the look alone |
| `FilterChip`, `ChipRow` | One filter, and the row that scrolls on a phone and wraps on desktop |
| `Chip` | A plain fact, not pressable. |
| `FormField` | Label, hint and error around a field, and the classes for each kind of field |
| `Toggle` | An on or off switch |
| `SideNav` | The menu of a settings area: a column on desktop, a row on a phone |
| `InitialsTile` | A lit square with a logo or initials |
| `DiscoBall` | Every disco ball. Still, or turning with `spinning`: the home planner card, the tab bar and the 404 page. Drawn by `lib/disco-ball.ts` |
| `FloorTiles` | A dance floor with lit tiles, where a photo would be |
| `StatTile` | One number on a dashboard |
| `EmptyState` | Empty, missing and failed states |
| `Sheet` | A panel over the page: from the bottom on a phone, centred on desktop |
| `Toast` | A short message after something worked or failed |

## Shell: `components/layout/`

| File | What it is |
|---|---|
| `SiteShell` | Header, page, footer and tab bar, in order |
| `SiteHeader` | The top bar, both sizes |
| `LogoIntro` | The logo writing itself over the first page of the day, on every page. `lib/logo-intro.ts` decides when |
| `TabBar` | Home, Events, the disco ball, Clubs, You |
| `SearchBox` | The search field with suggestions |
| `AccountMenu`, `AccountMenuItems` | The avatar panel, and its contents shared with the You sheet |
| `SiteFooter`, `footer-links.ts` | The footer, and its links shared with the You sheet |
| `routes.ts` | Which pages bring their own top or bottom bar on a phone |
| `useAccountLinks.ts` | Which personal links this person gets |

## Shared by pages

| Component | What it is | Used by |
|---|---|---|
| `event/EventPhotoCard` | An event as a photo card, in three sizes | Home, event, `EventGrid` |
| `event/EventRow` | An event as a row: photo, time, name, place, actions | My events, profile, club page |
| `event/SaveHeart` | The heart | Event cards, event page |
| `event/SpotButton` | Save your spot, You're going, full, over | Home banner, event page |
| `event/InviteButton` | The labelled button, and `InviteIconButton` for cards | Event page, event cards |
| `event/InvitePanel` | WhatsApp, Instagram and Copy link | Both of the above |
| `event/BrandIcons` | The two brand marks | `InvitePanel` |
| `club/ClubTile` | A club to follow | Home, clubs |
| `club/FollowButton` | Follow, Following | Club tiles, club page, event page, planner |
| `event/EventPoster` | An Instagram poster shown whole | Event page, event cards |
| `event/EventGrid` | Event cards in a grid | Events list, club page, dashboards |
| `event/AddToCalendarLink` | Opens Google Calendar with the event filled in | My events |
| `event/CreateEventForm`, `EventFormatPicker` | The event form | Create and edit event |
| `club/ClubGrid` | Club tiles in a grid | Search, my clubs |
| `club/ClubManageLink` | The edit link, for people who run the club | Clubs, club page |
| `club/ClubEventTabs`, `ClubEventTabButtons` | Upcoming and past events of a club | Club page |
| `club/ClubSocialLinks` | A club's links | Club page |
| `club/CreateClubForm`, `ClubFormErrorBoundary` | The club form | Start a club page |
| `club/ClubPreview`, `ClubPictureFields` | How the club will look, and its logo and photo pickers | Start a club page |
| `club-page/ClubCover` | A club's first photo, or `FloorTiles` | Club page, `ClubPreview` |
| `PhotoFileUploadPreview` | Pick photos and see them; `dropzoneClasses` for a single one | Club and event forms |
| `ProtectedRoute` | Sends a signed-out person to sign in. A convenience, not a boundary | Every personal page |

## Page components

| Folder | Components |
|---|---|
| `home/` | `HomeEvents` server data · `HomeHero` banner · `Slideshow` its slides, dots and swiping · `HomeFilter` the chosen filter · `HomeFeed` filters and list · `IntentTiles` phone tiles · `EventMosaic` the grid · `PlannerBanner` · `HomeClubs` |
| `event-page/` | `EventHero` · `EventFacts` · `EventDetails` · `EventLocation` hidden until events have an address · `GoodToKnow` hidden until events have notes · `EventTags` · `EventActions` card and bar · `OrganizerCard` · `EventManageLink` · `MoreThatWeek` |
| `clubs-page/` | `ClubsHero` · `ClubDirectory` · `ClubSectionList` · `StartClubCard` |
| `club-page/` | `ClubHero` · `ClubCover` · `ShareClubButton` · `ClubPhotos` · `MoreClubs` |
| `planner/` | `PlannerProvider` · `PlannerShell` · `ChatDrawer` · `ConversationSidebar` · `ConversationRow` · `MessageMeter` · `PlannerChat` · `PlannerEmptyState` · `PlannerTitle` · `AssistantMessage` · `PickCard` · `TakeAllButton` · `ActionLine` · `PlannerComposer` |
| `notifications/` | `NotificationBell` · `NotificationsScreen` · `NotificationList` · `NotificationItem` · `MarkAllRead` |
| `auth-components/` | `AuthModal` the prompt · `AuthTiles` its row of tiles · `SignInFlow` Google or an emailed code · `AuthTextField` · `AuthDivider` · `GoogleAuthButton` · `GoogleProvider` · `AuthModalUrlTrigger` opens the prompt from a link |
| `my-events/` | `MyEventsList` · `NextEventCard` · `EventDateFilter` · `EmptyFloor` |
| `profile/` | `ProfileHeader` · `ProfileSocialLinks` · `VibeTiles` · `ProfileClubs` |
| `profile/edit/` | `SettingsNav` · `SettingsPanel` · `settings-sections.ts` the five sections · `ProfileSectionState` · `InterestPicker` · `SubjectPicker` · `ToggleRow` · `CloseAccount` · `SaveChangesBar` |
| `manage/` | `ManageSidebar` · `ClubEditForm` · `ClubInstagramPanel` · `TransferOwnershipPanel` · `ClubRoleBadge` |
| `admin/` | `AdminInstagramImport` · `AdminClubs` · `ProposalPictures` · `DeleteClub`, also on a club's Overview |
| `legal/` | `LegalSections` the page and its parts · `LegalContents` the list of sections, and which one is being read |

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
