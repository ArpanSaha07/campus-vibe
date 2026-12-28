# User profiles

**Code as of:** `f96e97c` — scheduled refresh 2026-12-28, re-stamped: `git diff e81df9e..f96e97c` over this doc's mapped paths is empty, because that range is the backend deploy workflow (PR #95), the Tomcat and Trivy fix (PR #98), Spring Boot 4 and Jackson 3 (PR #100) and docs, none of which touch what this doc describes. Before that, `e81df9e` — scheduled refresh 2026-12-03, re-stamped without a content change: `git diff ef35366..e81df9e` over this doc's mapped paths is empty, because that range touched only `.github/workflows/delete-staleness-branch.yml`, `.claude/CLAUDE.md` and docs. Before that, `ef35366` — re-stamped 2026-11-30 without a content change: `git diff 0edfd4b..ef35366` over this doc's mapped paths is empty, because PR #92 (Terraform) touched only `infra/`, the workflows, `verify.mjs`, the AWS guard and docs. Before that, `0edfd4b` — scheduled refresh 2026-11-30: `git diff 0f4e1df..0edfd4b` over the mapped paths is empty, so nothing this document describes changed; re-stamped only. Before that, `0f4e1df` — the whole document was re-read against
`git diff b2695c6..0f4e1df` over `user/profile/`, `taxonomy/`,
`app/(protected)/profile/`, `components/profile/` and `lib/profile*`, as a
scheduled refresh on 2026-11-26. The endpoint behaviours are covered by
`UserProfileIT`, `NotificationPreferencesIT`, `taxonomy/InterestCatalogueIT` and
`MyAccountIT`, all of which run against real PostgreSQL with
`ddl-auto: validate`.

Two changes since the original write-up are worth knowing before reading on.
The link rule moved out of this package on 2026-09-10 — `ProfileLinks` became
`common/WebLinks`, `normaliseProfileLink` became `normaliseWebLink` in
`app/lib/links.ts`, and Instagram became a handle the server turns into a URL.
And the interest catalogue moved out of `user/profile` into the `taxonomy`
package with the club and event vocabularies (`d1d915f`), gaining its twelve
groups as real rows (V26) and sixteen new interests (V27). `InterestPicker` is
now shared with the club and event forms; its `title`, `description`, `max` and
`capChoices` props exist for them, and **this page passes none of them**
(`app/(protected)/profile/edit/interests/page.tsx:39-42`).

**State:** live. Profile content and email preferences persist end to end.
**Two things are deliberately still missing** and are written up in
*Known gaps*: nobody can view anybody else's profile, so the two visibility
toggles govern nothing yet; and there is no photo upload. Interests are now
read, but only by the AI planner.

---

## In one paragraph

A profile is the part of a student the account itself does not hold: a bio, a
degree and faculty, the subjects they study, three social links, a set of
interests, and two switches for what other people are allowed to see. It lives
in its own table keyed on the user id rather than as columns on `users`, and it
is written by one endpoint that replaces the whole thing at once. Interests are
drawn from a fixed vocabulary held in the database and enforced by a foreign
key; subjects, next to them, are free text. Email preferences are five booleans
in a third table with their own endpoint, because they answer a different
question for a different reader. On the frontend, one provider loads the profile
once for all five settings screens, and that is not a performance decision — it
is what stops the editor erasing itself.

---

## Read this before you change anything here

- **The write replaces everything.** `PUT /api/v1/users/me/profile` is not a
  patch, and the four editor screens each submit a *whole* profile even though
  each shows a slice of one. That is only safe because `ProfileProvider` loads
  one profile above all of them. **Anything that builds a draft from
  `emptyProfile()` instead of the loaded profile will erase every field it does
  not show, the first time someone presses Save.** `savingReplacesEverythingRatherThanMerging`
  in `UserProfileIT` pins the server half of this.
- **`WebLinks.normalise` checks the scheme before assuming https, and that
  order is the security property.** Reversed, `javascript:alert(1)` becomes
  `https://javascript:alert(1)` — an https URL that passes a scheme check and
  reaches an `href`. There is a test named after exactly that on both sides of
  the wire. **It was `user.profile.ProfileLinks` and package-private until
  2026-09-10**, which is why a club's contact links were never checked at all:
  the rule existed and club code could not reach it
  ([BUG-048](../bugs/fixed_bugs.md#bug-048)). It is now
  `common/WebLinks` with three callers — this profile, `ClubService.update` and
  a club proposal.
- **Instagram is a handle, not a link, on both this form and the club's.**
  `WebLinks.normaliseInstagram` strips a leading `@`, validates against
  Instagram's own character rule and returns `https://instagram.com/<handle>`;
  a pasted `instagram.com` URL is reduced to its handle and any other host is
  refused (Arpan, 2026-09-10). **The pattern is checked before anything is
  concatenated**, which is what makes building that URL by string join safe.
  The stored value is still the full URL — that is what an `href` needs — so
  the editor strips it back to a handle on load.
- **`UserProfile` is not on `User`, and must not become so.** `User` is the
  Spring Security principal and `JWTAuthenticationFilter` re-loads it on every
  authenticated request. Separately, the frontend contract test keys on
  `Record<keyof User, true>`, so a field added to `User` fails type-check until
  the backend serialises it too.
- **A profile stores interest *slugs*, never labels.** The label is the part
  that gets revised, and keying on it would move everybody's choices whenever a
  word changed.
- **Absence is a supported state.** Every account that predates this work has no
  profile row, so a read with no row answers with a complete empty profile
  rather than a 404, and a write creates the row on the way past.

---

## Why a separate table

`users` is the security principal. `JWTAuthenticationFilter` looks the row up on
every single authenticated request in order to decide what the caller may do,
and nothing on a profile participates in that decision. Putting a bio in that
query would make every request in the system pay for a column two screens read.

The table is keyed on `user_id` as its primary key rather than carrying its own
`BIGSERIAL`. A profile has no identity apart from the person it describes and
there can only ever be one, so a shared primary key says both of those things in
the schema instead of in a comment plus a unique index.

### Why the row is created lazily

Not at sign-up. Every account that exists today predates the table, so a
create-on-registration hook would still have to cope with profiles that are
absent — and then a profile would have two ways to come into being instead of
one. Creating it on first write means there is exactly one path, and the *no row
yet* case is exercised constantly rather than only by old accounts.

---

## Why the write is a PUT

This is the decision the whole feature is shaped around, and it comes from the
UI rather than from taste.

The editor is five screens behind a rail. Three of them — *Edit profile*,
*Program info*, *Interests* — each own a slice of one profile, and each calls
the same save with a complete `UserProfile` object. When nothing persisted, that
was harmless. The moment it does, the question becomes: what does it mean for
*Program info* to submit `bio: null`?

There are two honest answers and one dishonest one.

- **PATCH with absent-means-untouched.** A Java record cannot distinguish an
  absent key from an explicit `null` without wrapping every component in an
  `Optional` or a `JsonNullable`. That is real machinery, invented here, to
  express something no caller actually needs.
- **PUT with full replace.** `null` means *clear this field* and nothing else.
  The cost is that the client must hold the whole profile before it may save —
  which is a requirement, not an accident, and is met by `ProfileProvider`.
- **PATCH where null means untouched.** Rejected: it makes clearing a bio
  impossible, which is a thing people legitimately want to do.

PUT was chosen. The consequence is documented at both ends: on
`UserProfileUpdateRequest`, on `saveProfile`, and in `ProfileProvider`'s header,
because the invariant lives on the frontend and the endpoint cannot enforce it.

The name is the exception. It sits on `users`, not on the profile, so it is
written by `PATCH /api/v1/users/me` — genuinely a patch, changing one named
field and leaving the rest of the account alone. The *Edit profile* screen
therefore makes two calls, and only makes the first one when the name actually
changed.

---

## The interest catalogue

Interests are a closed vocabulary; subjects, sitting next to them in the same
form, are free text. The asymmetry is deliberate and worth not *fixing*.

An interest exists so that two people who both picked it are discoverable as the
same thing. `Board games`, `board games` and `Boardgames` are three groups of
one, so the value has to come from a shared list. A subject is never matched
against anything — nobody can enumerate every course McGill offers, and a closed
list that is missing your programme tells you your programme does not exist.

The list lives in `interest_catalogue`, seeded by `V20`. That makes it Flyway's
by the `database-lifecycle` rule for system lookups: it must exist identically
in every environment, it changes rarely, and no user action creates or destroys
a row. The schema (`V19`) and the rows (`V20`) are separate files so that
revising the list later is a new migration rather than an edit to an applied
one — which is exactly how it has since been revised.

**Two levels, in one table.** V26 replaced the free-text `category` column with
a self-referencing `parent_slug`
(`V26__add_interest_groups.sql:23-33`), turning the twelve picker groups into
rows of their own so an event can be tagged with a group, and dropped the old
column. A group has a null parent; an interest names its group. V27 added
sixteen interests the event vocabulary exposed as missing. The table now holds
104 rows: V20's 76, the twelve groups and V27's sixteen
(`InterestCatalogueIT.java:77`). The profile picker offers only the leaves —
groups are headings and filter options there
(`InterestPicker.tsx:71`, `InterestPicker.tsx:84`) — but the server does not
refuse a group slug on a profile; `requireKnownInterests` checks only that the
slug exists.

**It is no longer profile code.** The entity, repository and `InterestDTO` live
in `com.campusvibe.taxonomy`, beside `club_categories` and `event_formats`, and
the same list backs club tags and event topics as
[ADR-001](../decisions/ADR-001-three-taxonomy-vocabularies.md) proposes. The
profile reaches it only through `TaxonomyService`.

**Keyed on `slug`, not `label`.** The 76 original entries were invented for a campus
audience and have had no product review, so renames are likely. With a label
key, renaming `LGBTQ+` would have to rewrite every `user_interests` row that
referenced it inside the same migration, or orphan them. With a slug it is an
`UPDATE` of one column in one row and nobody's selections move.

**`GET /api/v1/interests` is public**, served by `TaxonomyController`
(`taxonomy/TaxonomyController.java:34-37`), and the frontend fetches it rather
than holding a copy — through `getInterests` in `lib/taxonomy.ts:27-29`, which
replaced the one that sat in `lib/profile.ts`, behind the
`useInterestCatalogue` hook the picker calls. It answers both levels in picker
order (`TaxonomyService.java:52-58`). It previously held the only copy, as
`INTEREST_CATEGORIES` in `lib/profile-options.ts`. That constant is gone: two vocabularies that must
agree with nothing checking that they do is precisely the failure
`contracts/api-dto-fields.json` exists to prevent, and it should not be
reintroduced one directory over. `DEGREES` and `MCGILL_FACULTIES` stayed in that
file, because nothing stores a foreign key to a degree — and faculties get
renamed, which a `CHECK` constraint would turn into a migration that has to ship
before the frontend can.

**The FK is `ON DELETE RESTRICT`, not `CASCADE`, and that asymmetry is
intentional.** Deleting a *profile* should take its choices with it; retiring an
*interest* should not silently delete it from every profile that picked it.
RESTRICT makes that attempt fail loudly, so retiring an entry is a decision
somebody makes on purpose.

The service still checks slugs against the catalogue before writing, so an
unknown one is a 400 naming the slug rather than a constraint violation
surfacing as a 500. The key is what makes the guarantee true; the check only
decides what the caller is told. The check is no longer the profile's own:
`UserProfileService` calls `TaxonomyService.requireKnownInterests`
(`UserProfileService.java:94-95`), the one validator every slug-accepting write
path shares (`TaxonomyService.java:111-116`, `:133-158`). It also deduplicates,
drops blanks and enforces a cap; the profile passes `MAX_INTERESTS = 76`
(`UserProfileService.java:36-43`), whose comment says a profile has no cap.
**That number predates V27 and is now smaller than the 92 pickable interests**,
so a profile choosing more than 76 is refused with *interest takes at most 76
values* while the picker, given no `max`, lets it be chosen.

---

## Why email preferences are their own table

They are not profile content. A profile is what other students see; preferences
are what the mail path may send, and the two are read by different code for
different reasons. When something eventually asks *may I email this person about
tomorrow's event*, it should read five booleans without dragging a bio, a
faculty and three social links along with it — and a profile read should not be
loading mail policy either.

**A read does not create a row.** `NotificationPreferencesService` returns a
transient entity when none exists. Persisting on read would turn every visit to
the settings screen into an INSERT and, worse, would freeze today's defaults into
rows for people who never touched a switch — so changing a default later would
only affect accounts that had never looked at it.

That makes the entity's field initialisers the *meaning* of an absent row, and
they have to agree with `V21`'s column defaults and with the editor's initial
state. All three say the same thing: everything on except `productNews`. Four of
them are why somebody signed up; the fifth is marketing they did not ask for.

**There is deliberately no switch for password resets or email confirmations.**
Those are transactional — the person asked for each one — and a preference that
could silence them would lock somebody out of their own account with no way
back in.

---

## The social links

Three columns, not the single opaque JSON string that `clubs.social_links` uses.
That column is unvalidated, the contract test can only see one field name for
it, and every reader has to parse it and handle the parse failing. Naming the
three links lets the schema, the DTO and the TypeScript interface all agree, and
the deliberate divergence from the existing table is recorded in `V18` so it
does not read as an oversight.

### The check happens twice, on purpose

`normaliseWebLink` (`frontend/app/lib/links.ts`) runs in the browser and is
therefore **not a control** — anything holding a token can PUT straight past it.
`WebLinks.normalise` (backend) is the control. The frontend copy stays
because it guards the *render*, and a row written before the server rule existed
would still reach an `href`.

Both moved on 2026-09-10 — from `user.profile.ProfileLinks` and from
`app/lib/profile.ts` — and neither changed behaviour in the move. They were
profile-shaped names for a rule that clubs needed too, and being package-private
was the reason clubs had gone without it
([BUG-048](../bugs/fixed_bugs.md#bug-048)).

Both refuse any scheme other than http and https, and both check the scheme
*before* assuming https for a bare `facebook.com/someone`. Both have a test
named after that ordering, because the failure is silent: reverse the two steps
and every hostile scheme becomes a valid-looking https URL.

**Instagram no longer goes through that path on the way in.** The field takes a
handle and the server builds the URL, so what is checked is the handle pattern
rather than a scheme — see the bullet in *Read this first*. The stored value is
still an ordinary https URL, so the *render* side is unchanged: it goes through
`normaliseWebLink` with the other two.

One known false refusal: `instagram.com:443/x` is read as a scheme of
`instagram.com`, because dots are legal in a scheme, and is refused. Nobody types
that, and the alternative — special-casing anything containing a dot — is a rule
an attacker gets to aim at.

---

## The frontend shape

```
app/(protected)/profile/
├── layout.tsx              mounts ProfileProvider over everything below
├── page.tsx                the read-only profile
└── edit/
    ├── layout.tsx          the settings rail (server component)
    ├── page.tsx            name, bio, links, visibility  → 2 endpoints
    ├── program/page.tsx    degree, faculty, subjects
    ├── interests/page.tsx  the picker
    ├── notifications/page.tsx   loads and saves independently
    └── account/page.tsx    email (local only), password reset, closure (disabled)
```

`ProfileProvider` is mounted at `(protected)/profile/layout.tsx` rather than at
`profile/edit/layout.tsx`, so that moving between viewing your profile and
editing it does not refetch — and, far more importantly, so the editor's
sections cannot each start from a different idea of what the profile is.

**Notifications loads its own data** rather than going through the provider.
They are not profile content, and unlike the profile they are edited by exactly
one screen which owns all five switches. There is no slice to clobber.

### Two seams that had to be widened

- **`useEditableForm` gained `reinitialise(next)`.** `initial` is only read on
  the first render — `useState` ignores it afterwards — so a form that mounts
  before its data arrives had no way to pick that data up. Distinct from
  `commit`, which promotes what the user typed; `reinitialise` discards the
  draft, so it is only ever called with a value from the server.
- **`AuthContext` gained `refreshUser()` and `applyUser(user)`.** `user` is
  fetched once, on mount. Renaming yourself would otherwise leave the navbar and
  the profile header showing the old name until a reload. `applyUser` is the
  cheap path for a caller that already holds the PATCH response, which is what
  the edit screen uses.

`SaveChangesBar` now shows what the server said rather than a fixed sentence.
The refusals this screen can provoke are specific and actionable — a link that
is not http, an interest outside the catalogue, too many subjects — and *try
again in a moment* is wrong for every one of them, because trying again
unchanged will fail again.

---

## The API contract

Four DTOs were added to `contracts/api-dto-fields.json` and to both asserting
tests: `UserProfileDTO`, `ProfileSocialLinksDTO`, `NotificationPreferencesDTO`,
`InterestDTO`. `InterestDTO` has since moved to `com.campusvibe.taxonomy`, and
its third field is now `parentSlug` where it was `category`
(`contracts/api-dto-fields.json:87`), the wire side of V26.

**`ProfileSocialLinksDTO` is contracted in its own right, and that is not
redundant.** The contract records a nested object as a *single field name* —
`UserProfileDTO` contributes `socialLinks` and says nothing about what is inside
it, exactly as `MyEventDTO` contributes `event`. Without an entry of its own,
renaming `instagram` on one side would break the app with both suites still
green. Pinning it required extracting the previously-anonymous inline object type
in `types/index.ts` into a named `ProfileSocialLinks` interface, because
`Record<keyof T, true>` needs a name to key on.

Both sides carry a symmetry test, so a half-finished change fails loudly rather
than quietly stopping checking something.

---

## Endpoints

| Method | Path | Auth | Notes |
|---|---|---|---|
| `GET` | `/api/v1/users/me/profile` | required | Complete empty profile when no row exists |
| `PUT` | `/api/v1/users/me/profile` | required | Full replace; answers with what was stored |
| `GET` | `/api/v1/users/me/notification-preferences` | required | Defaults when no row exists |
| `PUT` | `/api/v1/users/me/notification-preferences` | required | Full replace |
| `PATCH` | `/api/v1/users/me` | required | `{ name }` only; answers with `UserDTO` |
| `GET` | `/api/v1/interests` | **public** | The catalogue, both levels, already in order — `TaxonomyController` |

Everything under `/api/v1/users/me` needed **no** `SecurityFilterChainConfig`
entry — it is in no `permitAll` list and falls through to
`.anyRequest().authenticated()`. `GET /api/v1/interests` needed one, and it sits
inside the existing public-GET block beside its two sibling vocabularies,
`/api/v1/club-categories` and `/api/v1/event-formats`
(`SecurityFilterChainConfig.java:111-113`); matchers are evaluated in order and
the first match wins, which is why the narrower `.authenticated()` matchers above
it must stay above it.

The acting user always comes off the token, never from a path variable. That is
what makes it impossible for one user to read or write another's profile, and it
is asserted directly (`oneUsersProfileIsInvisibleToAnother`,
`oneUserCannotRenameAnother`).

Note that an unauthenticated request answers **403, not 401** — that is app-wide
behaviour from `DelegatedAuthEntryPoint` routing `AuthenticationException`
through `DefaultExceptionHandler`, not something specific to these routes.

---

## Known gaps

1. **Nobody can view anybody else's profile.** `showInterests` and
   `showSocialLinks` are stored, editable, and govern how a profile looks *to
   other people* — and `/profile` only ever shows you your own, where you always
   see everything. **Both switches currently control nothing.** Closing this
   needs a route, a decision about what a visitor may see, and a public read
   endpoint; the visibility flags are already in place for it.
2. **Interests are read only by the AI planner.** `PlannerCandidateRepository`
   loads them and `PlannerRetrievalService.java:105` feeds them to the ranker
   ([`ai-planner.md`](ai-planner.md)). Nothing else uses them yet — there is no
   *clubs you might like* or interest-ranked feed — so the picker's own copy,
   *we'll use these to suggest clubs and events worth your time*, is kept only
   inside the planner.
3. **No photo upload.** `ProfileAvatar` draws the first initial, and the editor
   says so in words rather than showing a disabled button. There is no avatar
   column on `users` or on the profile. S3 is already wired for club logos and
   event banners, so it is the same path with a different owner.
4. **The email address cannot be changed.** The field renders on
   `/profile/edit/account` and its Save commits locally only. It is the login
   identifier, so it needs a confirm-by-mail round trip — `AuthTokenPurpose`
   would gain an `EMAIL_CHANGE` member and `auth_tokens` (V11) already has the
   machinery.
5. **Account closure has no endpoint.** The confirmation panel is built and its
   destructive button is deliberately `disabled` with a note, because the
   nearest wired action is sign-out and that would tell somebody their data was
   gone while every row of it remained. A club owner cannot simply leave, so
   closure has to refuse or force a transfer first.
6. **The catalogue and the faculty list have had no product review.** 92
   interests in twelve groups, invented for a campus audience, and 12 faculties
   transcribed by hand — and faculties do get renamed.
7. **The catalogue is shared now, while its ADR is still Proposed.**
   [ADR-001](../decisions/ADR-001-three-taxonomy-vocabularies.md) says clubs
   carry tags drawn from this same `interest_catalogue` and events take their
   topics from it too, with a separate events-only format list. That is what
   `d1d915f` built: `club_categories` (V23, V24), `club_interests` (V25, capped
   at eight per club), `event_topic_assignments` and `event_format_assignments`
   (V28) and `event_formats` (V29), with `event_categories` dropped in V30 and
   `user_preferred_categories` in V22. ADR-001 itself still reads *Proposed —
   awaiting Arpan* in the decisions index, so the code is ahead of the decision.

   For this table the consequences are settled: the missing entries (such as
   `engineering`) arrived in V27, and the overloaded `category` column the
   original write-up worried about is gone — V26 replaced it with `parent_slug`
   rather than renaming it.
