# Passwordless sign-in

**Status:** shipped 2026-12-28 (`2c3a9a9`, PR #111); approved by Arpan 2026-12-27 · **Date:** 2026-12-27

## Goal

Nobody can use CampusVibe with an email address they do not control. Signup and
login become one path: enter an email, enter the 6-digit code, and new people
add their name. Google sign-in stays. Passwords are gone. Regular users stay
signed in and rarely see a code.

## The flow

1. **Email.** Google button, or an email field. Turnstile runs in the
   background and shows a checkbox only if it needs one. A near miss of a common
   domain shows *Did you mean gmail.com?*, which fills it in when clicked and
   never blocks.
2. **Code.** Shows the address prominently, with **Wrong email? Change it**,
   which keeps what was typed. **Resend** unlocks after 30 seconds, and a
   reminder appears then: *Still nothing? Check the spelling above, then your
   spam folder.*
3. **Name.** New people only. The account is created here, never earlier.

**Signing out.** *Sign out* remembers the browser: next time shows **Continue
as Sam**, with no code, beside **Use another account**. *Sign out and forget
this device* asks for a code next time.

## Out of scope

- Passkeys, text-message codes and Facebook sign-in
- Changing an account's email address
- A list of signed-in devices, and *sign out everywhere*
- Reading SES bounces to report an address that cannot receive mail
- The club official-email round trip (ADR-006)
- Setting up SES itself: Arpan's, [`connecting-ses.md`](../architecture/connecting-ses.md)

## Decisions taken

By Arpan, 2026-12-27:

- Passwords removed entirely; Google or an emailed code, with Turnstile ([ADR-031](../decisions/ADR-031-passwordless-sign-in-google-or-emailed-code.md))
- One path for signup and login, and no account until the code is accepted
- Sessions renew with use and end after 90 days away ([ADR-032](../decisions/ADR-032-session-in-an-httponly-cookie.md))
- Sign-out remembers the browser, with a separate option to forget it
- Platform admins sign in with Google only, in every environment including
  local. Club owners and club admins sign in like everyone else
- A platform admin's sign-out always forgets the device: no *Continue as …*
- A code request waits for Turnstile while Cloudflare is up, and goes through
  without it, on rate limits alone, while Cloudflare is down
- Everyone is signed out once at cutover; accounts and data are kept
- Typo suggestions for common domains; no DNS check
- Resend after 30 seconds, with the reminder

Proposed here, approved with this spec:

- **Codes:** last 10 minutes, 5 wrong tries each, and a new one cancels the last.
  At most 5 per address per hour. Stored as an HMAC with a server secret,
  because a plain hash of 6 digits is trivial to reverse.
- **The code is never in the subject line**, since `SmtpMailSender` logs
  subjects (`SmtpMailSender.java:43-44`). Mail is sent after the commit.
- **The backend decides that Cloudflare is down, never the browser.** A request
  with no Turnstile token is refused unless the backend's own call to Cloudflare
  fails too. Otherwise a bot could skip the check by claiming an outage. Someone
  whose browser blocks Turnstile is told so, and can use Google.
- **Session renewal has its own rate limit.** The auth limit is 20 requests a
  minute per IP (`application.yml:147`), which a campus network could share.
- **Old JWTs are refused** because they carry no session id.
- **The `password` column stays, nullable and unused, for one release**, so the
  previous version can still be redeployed. A later migration drops it.

## Open questions

None.

## Before this merges to `main`

A backend merge to `main` deploys by itself, so all of these come first:

- [x] SES out of the sandbox and sending from production
- [x] A test code received at a `mail.mcgill.ca` inbox and a Gmail inbox. **Checked
      after the merge**, and McGill put it in Junk
- [x] Turnstile widget created; site key in Vercel, secret key in Elastic Beanstalk.
      The secret was wrong at release, so sign-in by email answered 503 until Arpan
      corrected it
- [x] CloudFront passes `Cookie` and `Set-Cookie` on the auth paths: sign-in works on
      the live site
- [x] Every platform admin address confirmed to be a Google account. **Confirmed by
      Arpan after the merge**, not before it

**Added after release:** the message an admin sees after entering a code now says it
is a platform admin account, and the code step names the sender and the Junk folder
at once instead of after 30 seconds.

## Files expected to change

- **Backend:** `auth/`, `auth/token/`, `jwt/`, `mail/`, `security/`,
  `security/ratelimit/`, `bootstrap/`, `seed/DevDataSeeder.java`,
  `clubadmin/ClubAdminService.java`, `user/User.java`, `application*.yml`
- **Migrations:** login codes; sessions; relaxing V10's rule that a `LOCAL`
  account has a password. V45 or later, numbered at build time because the event
  location spec also expects V45.
- **Frontend:** `components/auth-components/`, `lib/auth-context.tsx`,
  `lib/user.tsx`, `lib/api.tsx`, `lib/validators/authValidator.ts`,
  `next.config.ts` (CSP), `profile/edit/account/page.tsx`, `proxy.tsx`
  (deleted), and the privacy policy and terms, which mention passwords
- **Shared:** `contracts/api-dto-fields.json`, `docker/docker-compose.yml`,
  `docker/.env.example`

## Order of work

1. Migrations, codes and sessions in the backend, with tests
2. Turnstile and rate limits
3. The new modal, and session renewal in the frontend
4. Remove passwords, reset and confirmation links
5. Privacy policy, terms and docs

## Verification

- `node scripts/verify.mjs --all --full`
- New ITs: wrong, expired, reused and replaced codes; the sixth try; no account
  before the name step; a missing Turnstile token with Cloudflare up and down; renewal; sign-out then continue; forget; an old JWT
  refused; a platform admin refused a code and *Continue as …*; a foreign `Origin` refused; a Google sign-in
  to a formerly unconfirmed account
- Jest: the typo suggestion, the 30-second resend and reminder, changing the
  email, and two tabs signing out together
- In a browser with `node scripts/dev.mjs --rebuild`: the whole flow at phone and
  desktop width, using Turnstile's test keys and the code from the backend log

## To update at wrap-up

- `authentication.md` (largely rewritten), `user-roles.md`,
  `club-administration.md`, `connecting-ses.md`, `api-and-caching.md`
- `rules/backend-java.md` and `rules/frontend.md`, with the ADR triggers
- `bugs.md`: BUG-003 and BUG-067 resolved
- `todo.md`: close the items on finishing authentication, the forgot-password
  limit, revocation, `AUTH_REQUIRE_VERIFIED_EMAIL` and the invitation check; add
  dropping the `password` column and `auth_tokens`
- `product.md`, `STATUS.md`, `docs-map.json`
