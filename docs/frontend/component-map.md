# Component map

**Code as of:** `39e0816` · 2026-12-31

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
└── TabBar                         phone · You opens /you, not a sheet

Home  (main)/page.tsx
├── home/HomeFilterProvider        owns the chosen filter
│   ├── IntentTiles                phone · shown before the events, and without them
│   └── HomeEvents                 loads the events on the server
│       ├── HomeHero               desktop · home/Slideshow · event/SpotButton
│       └── HomeFeed               the filters and the list
│           ├── EventMosaic        event/EventPhotoCard
│           └── MoreAsYouScroll    phone, under Featured · event/EventPhotoCard
├── home/PlannerBanner             desktop
└── home/HomeClubs                 club/ClubTile

Event  (main)/events/[eventId]/page.tsx
├── event-page/EventHero           event/InviteButton · event/SaveHeart
├── EventFacts                     day, time, place with its map link, price
├── EventDetails · EventLocation · GoodToKnow · EventTags
├── EventPhotos                    every photo but the first, which is the banner
├── EventActionsCard               desktop · event/SpotButton
├── OrganizerCard                  club/FollowButton
├── HomepageCheckbox               only for platform admins · ui/CheckboxField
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

Events  (main)/events/page.tsx
└── events-page/EventsAgenda       owns the chosen day and kind, both in the address
    ├── DayTiles                   ten days as a lit floor · ui/MonthCalendar
    └── AgendaDays                 event/EventPhotoCard, or EventRows on a phone

Search  the same page, once the address has a search
└── search-page/SearchResults      All, Events, Clubs
    ├── ResultMosaic               event/EventPhotoCard · EventRows on a phone
    ├── club/ClubGrid
    └── planner/PlannerStrip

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

My calendar  (protected)/my-calendar/page.tsx
├── ui/ScreenTitle                 the month, Today and the arrows beside it
├── EventMonth                     the grid. lib/month-events.ts places the events
└── DaySheet                       ui/Sheet with one day's events

My clubs  (protected)/my-clubs/page.tsx
├── club/ClubGrid
└── event/EventRows                coming up from the clubs you follow

You  (main)/you/page.tsx, a phone's account menu
└── you/YouScreen                  layout/AccountMenuItems

Create and edit an event  (protected)/create-event, manage/[clubId]/events/[eventId]/edit, …/drafts/[draftId]/edit
└── event-form/EventForm           CreateEvent picks the club first
    ├── ui/PreviewForm             the form beside EventCardPreview
    ├── ui/FormSection             EventDateTimeField · RepeatField · RegistrationFields · PlaceField · EventFormatPicker · GoodToKnowFields · ui/EditablePhotos
    ├── EventPagePreview           the whole page, before it exists
    └── DeleteEvent                edit only

Clubs you manage  (protected)/manage/page.tsx
├── manage/InvitationCard          also (protected)/invitations
├── Clubs                          ManagedClubCard
└── Drafts                         DraftList, of every club you run

Club dashboard  (protected)/manage/[clubId]/     a phone's Overview is the menu
├── club-sections.ts               the sections, for ui/SideNav and ui/LinkList alike
├── Overview                       ui/StatLink · NextUpCard · ClubSetup until the first event · OfficialEmail
├── Club page                      ClubEditForm: club/ClubFields · InterestChips · ui/EditablePhotos
├── Events                         ManagedEventRow · DraftList of DraftRow, both rows with DeletePrompt
│   └── one event                  EventPeople: who is going
├── Instagram                      ClubInstagramPanel
├── Team                           TeamMember · InviteAdmin · HandOver
└── Activity                       lib/club-activity.ts

Admin  (protected)/admin/page.tsx
├── ui/StatLink
├── admin/AdminRequests            RequestCard · ProposalPictures
├── AdminInstagramImport           ImportRuns
└── AdminClubs                     DeleteClub

About  (main)/about/page.tsx

Did not load  error.tsx in each route group, and global-error.tsx
└── ui/LoadError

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
| `LinkedText` | What a club wrote, with its links clickable in a new tab. Found by `splitLinks` in `lib/links.ts` |
| `CheckboxField` | A box to tick, with its label and a line under it |
| `Chip` | A plain fact, not pressable. |
| `FormField` | Label, hint and error around a field, and the classes for each kind of field |
| `Toggle` | An on or off switch |
| `SideNav` | The menu of a settings area, desktop only. A phone gets `LinkList` |
| `LinkList` | A panel of places to go, one row each |
| `FormSection` | One group of fields: a panel on desktop, a plain group on a phone |
| `PreviewForm` | A long form beside a picture of what it makes |
| `EditablePhotos` | The banner large, the others under it, and room to add more |
| `AddButton`, `RemoveButton` | Opens an optional field; clears a chosen file |
| `MonthCalendar` | A month to pick one day from |
| `CountBadge` | How many things wait, at the end of a menu row |
| `LoadError` | The lights went out: what every page shows when it could not load |
| `InitialsTile` | A lit square with a logo or initials |
| `DiscoBall` | Every disco ball. Still, or turning with `spinning`: the home planner card, the tab bar and the 404 page. Drawn by `lib/disco-ball.ts` |
| `FloorTiles` | A dance floor with lit tiles, where a photo would be |
| `StatLink` | One count on a lit tile, leading to what it counts |
| `StatTile` | One plain number. Only the old `/dashboard` still uses it |
| `EmptyState` | Empty and missing states |
| `Sheet` | A panel over the page: from the bottom on a phone, centred on desktop |
| `Toast` | A short message after something worked or failed |
| `Tooltip` | The name of an icon-only control, on hover and keyboard focus |

## Shell: `components/layout/`

| File | What it is |
|---|---|
| `SiteShell` | Header, page, footer and tab bar, in order |
| `SiteHeader` | The top bar, both sizes |
| `LogoIntro` | The logo writing itself over the first page of the day, on every page. `lib/logo-intro.ts` decides when |
| `TabBar` | Home, Events, the disco ball, Clubs, You |
| `SearchBox` | The search field with suggestions |
| `AccountMenu`, `AccountMenuItems` | The avatar panel, and its contents shared with the You page |
| `SiteFooter`, `footer-links.ts` | The footer, and its links shared with the You page |
| `ResultsSearch` | The search bar over the results on a phone |
| `useSignOut.ts` | Signing out, from the panel and the You page |
| `routes.ts` | Which pages bring their own top or bottom bar on a phone |
| `useAccountLinks.ts` | Which personal links this person gets |

## Shared by pages

| Component | What it is | Used by |
|---|---|---|
| `event/EventPhotoCard` | An event as a photo card, in three sizes | Home, event, `EventGrid` |
| `event/EventRow` | An event as a row: photo, time, name, place, actions | My events, profile, club page, dashboards |
| `event/EventRows` | A list of `EventRow`, each with a heart, for a phone | Events, search, my clubs |
| `event/SaveHeart` | The heart | Event cards, event page |
| `event/SpotButton` | Save your spot, You're going, full, over; `SignUpLinkButton` when the event has a ticket or registration link | Home banner, event page |
| `event/RegistrationClosed` | Registration is closed, and Already registered? Set as going under it | `SpotButton`, once registration has closed |
| `event/RemindButton` | Remind me, Reminder set | `SpotButton`, before registration opens |
| `event/RegistrationPanel` | When registration opens and closes, and a line from one to the other to the event | Event page, `EventPagePreview` |
| `event/InviteButton` | The labelled button, and `InviteIconButton` for cards | Event page, event cards |
| `event/InvitePanel` | WhatsApp, Instagram and Copy link | Both of the above |
| `event/BrandIcons` | The brand marks Lucide does not carry: WhatsApp, Instagram, Linktree | `InvitePanel`, `ClubSocialLinks` |
| `club/ClubTile` | A club to follow | Home, clubs |
| `club/FollowButton` | Follow, Following | Club tiles, club page, event page, planner |
| `event/EventPoster` | An Instagram poster shown whole | Event page, event cards |
| `event/EventGrid` | Event cards in a grid | Club page |
| `event/AddToCalendarLink` | Opens Google Calendar with the event filled in | My events |
| `club/ClubGrid` | Club tiles in a grid | Search, my clubs |
| `club/ClubManageLink` | The edit link, for people who run the club | Clubs, club page |
| `club/ClubEventTabs`, `ClubEventTabButtons` | Upcoming and past events of a club | Club page |
| `club/ClubSocialLinks` | A club's links | Club page |
| `club/CreateClubForm`, `ClubFormErrorBoundary` | The club form | Start a club page |
| `club/ClubFields` | Category and links fields | Start a club page, club dashboard |
| `club/ClubPreview`, `ClubPictureFields` | How the club will look, and its logo and photo pickers | Start a club page |
| `club-page/ClubCover` | A club's first photo, or `FloorTiles` | Club page, `ClubPreview` |
| `ProtectedRoute` | Sends a signed-out person to sign in. A convenience, not a boundary | Every personal page |

## Page components

| Folder | Components |
|---|---|
| `home/` | `HomeEvents` server data · `HomeHero` banner · `Slideshow` its slides, dots and swiping · `HomeFilter` the chosen filter · `HomeFeed` filters and list · `IntentTiles` phone tiles · `EventMosaic` the grid · `MoreAsYouScroll` the rest on a phone · `PlannerBanner` · `HomeClubs` |
| `event-page/` | `EventHero` · `EventFacts` · `EventDetails` · `EventPhotos` hidden with one photo · `EventLocation` hidden until events have an address · `GoodToKnow` hidden until events have notes · `EventTags` · `EventActions` card and bar · `CalendarButton` the event, or the opening · `SpotNote` the line under the button · `OrganizerCard` · `EventManageLink` · `HomepageCheckbox` · `MoreThatWeek` · `MoreDates` |
| `clubs-page/` | `ClubsHero` · `ClubDirectory` · `ClubSectionList` · `StartClubCard` |
| `club-page/` | `ClubHero` · `ClubCover` · `ShareClubButton` · `ClubPhotos` · `MoreClubs` |
| `planner/` | `PlannerProvider` · `PlannerShell` · `ChatDrawer` · `ConversationSidebar` · `ConversationRow` · `MessageMeter` · `PlannerChat` · `PlannerEmptyState` · `PlannerTitle` · `AssistantMessage` · `PickCard` · `TakeAllButton` · `ActionLine` · `PlannerComposer` · `PlannerStrip` the short way in, under search results |
| `events-page/` | `EventsAgenda` · `DayTiles` · `AgendaDays` |
| `search-page/` | `SearchResults` · `ResultMosaic` |
| `event-form/` | `EventForm` · `CreateEvent` · `EventCardPreview` · `EventPagePreview` · `EventDateTimeField` · `EventDayField` · `EventTimeSelect` · `RepeatField` · `CustomDates` · `RegistrationFields` the link and the two dates · `PlaceField` Google's suggestions · `EventFormatPicker` · `GoodToKnowFields` · `DeleteEvent` |
| `you/` | `YouScreen` |
| `notifications/` | `NotificationBell` · `NotificationsScreen` · `NotificationList` · `NotificationItem` · `MarkAllRead` |
| `auth-components/` | `AuthModal` the prompt · `AuthTiles` its row of tiles · `SignInFlow` Google or an emailed code · `AuthTextField` · `AuthDivider` · `GoogleAuthButton` · `GoogleProvider` · `AuthModalUrlTrigger` opens the prompt from a link |
| `my-events/` | `MyEventsList` · `NextEventCard` · `EventDateFilter` · `EmptyFloor` |
| `my-calendar/` | `EventMonth` · `DaySheet` |
| `profile/` | `ProfileHeader` · `ProfileSocialLinks` · `VibeTiles` · `ProfileClubs` |
| `profile/edit/` | `SettingsNav` · `SettingsPanel` · `settings-sections.ts` the five sections · `ProfileSectionState` · `InterestPicker` · `SubjectPicker` · `ToggleRow` · `CloseAccount` · `SaveChangesBar` |
| `manage/` | `club-sections.ts` the sections · `ManagedClubCard` · `InvitationCard` · `ClubSetup` · `NextUpCard` · `ManagedEventRow` · `DraftList` · `DraftRow` · `DeletePrompt` · `EventPeople` · `ClubEditForm` · `InterestChips` · `ClubInstagramPanel` · `TeamMember` · `InviteAdmin` · `HandOver` · `OfficialEmail` · `ClubRoleBadge` |
| `admin/` | `AdminRequests` the queue · `RequestCard` one answer · `ProposalPictures` · `AdminInstagramImport` · `ImportRuns` · `AdminClubs` · `DeleteClub`, also on a club's Overview |
| `legal/` | `LegalSections` the page and its parts · `LegalContents` the list of sections, and which one is being read |

## Behaviour without a look

| Hook, in `hooks/` | What it does |
|---|---|
| `useSignedInAction` | Runs an action, after signing up if needed |
| `useEventCounts` | How many are going to and saved each of a club's events |
| `useEventFlag` | One event's heart, spot or reminder: is it on, and a toggle |
| `useClubFollow` | One club's follow: is it on, and a toggle |
| `useCanManageClub` | Whether to show an edit link |
| `useDeleteEvent` | Deletes an event, wherever the button is |
| `useFormPhotos` | Photos chosen, kept, removed and made the banner, in a form |
| `useFeaturedFull` | Whether the homepage has no place left for a club |
| `useNowPast` | Renders again when a moment passes, so a page left open sees registration open |
| `useDialog` | Focus, Escape and scroll lock for anything modal |
| `usePopover` | Closes a small panel on Escape or a press outside |

| File, in `lib/` | What it holds |
|---|---|
| `my-events-context.tsx` | Which events are saved or going, once for the whole app |
| `followed-clubs-context.tsx` | Which clubs are followed, the same way |
| `notifications-context.tsx`, `notifications.ts` | The notifications, worked out from existing data until the backend sends its own |
| `event-filters.ts` | What each home filter means |
| `club-directory.ts` | Grouping and filtering the clubs page |
| `agenda.ts` | Events by day, and the ten days of the floor |
| `registration.ts` | Whether registration is open, and the words for it |
| `event-form.ts` | The event form as values: from the API, back to it, and what is missing |
| `event-repeat.ts` | The dates of a repeating event, in words, and only its next one for a list |
| `event-drafts.ts` | Reading, saving and publishing drafts |
| `club-activity.ts` | How each line of a club's activity reads |
| `places.ts` | Place suggestions, and the link to Google Maps |
| `event-path.ts` | The address of an event page |
| `event-text.ts`, `event-zone.ts` | How dates, places and titles are printed |
| `month-events.ts` | Which day, week and line of the month grid an event goes on |
| `hues.ts` | The four tile colours and club initials |
| `planner.ts` | Starters, follow-ups and limits |
