# Authentication

**Code as of:** `63b9fa1` — rewritten from the code on 2026-12-28, when passwords were removed ([ADR-031](../decisions/ADR-031-passwordless-sign-in-google-or-emailed-code.md)) and the session moved into a cookie ([ADR-032](../decisions/ADR-032-session-in-an-httponly-cookie.md)). Includes the platform-admin message and the Junk folder hint committed with this rewrite.

**Authors:** the agent that built passwordless sign-in. **No independent security
review has happened.** *Known gaps* is one engineer's reading, not a clearance.

**State:** live in production since 2026-12-28 (PR #111, `2c3a9a9`). Arpan signed
in with emailed codes at Gmail and McGill addresses, and SPF, DKIM and DMARC pass.

---

## In one paragraph

There are two ways into CampusVibe: a Google account, or a 6-digit code sent to
an email address. There are no passwords. Both prove the person controls the
address, so nobody can join or sign in with an address that is not theirs, and
no account exists until the code is accepted. A browser then stays signed in for
90 days after it was last used. Signing out normally leaves a *Continue as …*
button that needs no code; *Sign out and forget this device* does not. Platform
admins can use Google only. **Email is now critical:** if it stops working,
people without Google cannot sign in, and today nothing raises an alarm. McGill
mailboxes also put the code in Junk.

---

## Read this before you change anything here

- **`AuthenticationService` is not `@Transactional`, on purpose**
  (`AuthenticationService.java:24-31`). Mail goes out after the code is committed
  and without holding a database connection.
- **A wrong code returns empty; it must not throw inside the transaction**
  (`LoginCodeService.java`, `redeem`). An exception rolls back the failed-attempt
  count, which quietly makes guessing unlimited.
- **Only the backend may decide that Cloudflare is down.** The browser sends its
  request with no token when Turnstile is blocked, and the server refuses it
  unless its own call to Cloudflare also fails. Trusting the browser would let a
  bot skip the check by claiming an outage.
- **Only `AuthSessionController` reads the cookie, and every endpoint there checks
  `Origin` first.** That is why CSRF protection can stay off
  (`SecurityFilterChainConfig.java:34-45`). Another endpoint reading it means
  turning CSRF protection on.
- **The JWT must carry `sid`** (`JWTUtil.java:88-94`). A token without one predates
  ADR-032, when tokens lasted 15 days and some belonged to unproven addresses.
- **An unreachable server is not a sign-out**
  ([BUG-072](../bugs/fixed_bugs.md#bug-072)). `session.ts` stays `loading` and
  retries for 45 seconds.
- **Never put a code in a mail subject.** `SmtpMailSender` logs subjects.
- **Auth is a modal, not a route.** There is no `/login`; redirects go to
  `/?auth=login`.
- **Bound docs:** [`user-roles.md`](user-roles.md) owns the role model,
  [`api-and-caching.md`](api-and-caching.md) owns `apiFetch`, and
  [`connecting-ses.md`](connecting-ses.md) owns mail delivery.

---

## How it works

### Signing in with a code

```text
email + Turnstile token ─► POST /auth/code ─► code stored as an HMAC, then mailed
code + challenge id     ─► POST /auth/code/verify
                             ├─ account exists ─► signed in
                             └─ new address    ─► one-use signup token
name + signup token     ─► POST /auth/code/complete ─► account created, signed in
```

Every address gets the same answer at the first step, so it never says who has an
account. The browser needs the challenge id as well as the code, so knowing an
address is not enough to guess against it.

| Limit | Value | Where |
|---|---|---|
| Code lifetime | 10 minutes | `AuthProperties.Code` |
| Wrong tries per code | 5 | `AuthProperties.Code` |
| Codes per address per hour | 5 | `LoginCodeService.issue` |
| Wait before resending | 30 seconds | `AuthProperties.Code` |
| Time to enter a name | 15 minutes | `AuthProperties.Code` |
| Sign-in requests per IP per minute | 20 | `application.yml:137` |
| Session requests per IP per minute | 600 | `application.yml:140` |

The session limit is separate and larger because every page load of a signed-in
person renews a session, and a campus network can share one IP.

### Signing in with Google

`GoogleTokenVerifier` checks the ID token, an address Google has not verified is
refused ([BUG-031](../bugs/fixed_bugs.md#bug-031)), and the account is found or
created by address (`AuthenticationService.java:123`). Google's token is then
discarded: signing out of Google does not sign anyone out of CampusVibe.

### Staying signed in

The browser holds `cv_session`, a random secret in a cookie that is httpOnly,
`Secure`, `SameSite=Strict` and limited to `/api/v1/auth/session`
(`SessionCookie.java:20-44`). The `auth_sessions` table holds only its hash.

`session.ts` trades the cookie for a 15-minute JWT kept in memory and renews it a
minute early. Every other endpoint still takes the bearer header. Each renewal
restarts the 90 days.

| Action | What happens |
|---|---|
| Sign out | The row is marked signed out, so it issues nothing until *Continue as …* |
| Sign out and forget this device | The row and the cookie are deleted |
| Any sign-out by a platform admin | Always forgets (`AuthSessionService.java:83-92`) |
| Sign out in one tab | The others follow, over a `BroadcastChannel` |

### Platform admins

An admin who enters a correct code is refused with *This is a platform admin
account. Admins can only sign in with Google* (`AuthenticationService.java:144`).
Only someone who has just read that inbox sees it, so it tells a stranger nothing.
`AuthSessionService.usable` repeats the check on every use, which covers an
account promoted after it signed in with a code.

---

## File-by-file

### Backend

| Path | What it does |
|---|---|
| `auth/AuthenticationController.java` | `google`, `code`, `code/verify` and `code/complete` |
| `auth/AuthenticationService.java` | The two sign-in flows and account creation |
| `auth/code/` | Issues and redeems codes. V45, `login_codes` |
| `auth/session/` | The cookie, its row, and renew, continue and sign-out. V46, `auth_sessions` |
| `auth/turnstile/TurnstileVerifier.java` | Asks Cloudflare: `PASSED`, `REFUSED`, `UNAVAILABLE` or `MISCONFIGURED`. Warms its client up at start ([BUG-074](../bugs/fixed_bugs.md#bug-074)) |
| `auth/Secrets.java` | Random codes and tokens, hashing, constant-time comparison |
| `jwt/JWTUtil.java` · `JWTAuthenticationFilter.java` | Issues the JWT. The filter loads the user from the database on every request |
| `security/ratelimit/` | Per-IP budgets, in memory |
| `mail/` | `SmtpMailSender` when `spring.mail.host` is set, otherwise `LoggingMailSender`, which writes codes to the log |

### Frontend

| Path | What it does |
|---|---|
| `lib/session.ts` | Who is signed in, in this tab. The only holder of the token |
| `lib/auth-context.tsx` | Makes `session.ts` available to components |
| `lib/returning.ts` | A yes in `localStorage` that this browser was signed in last time, never who or a credential. With it the header waits for the session; without it *Sign in* shows from the first paint |
| `hooks/useTurnstile.ts` | Runs the bot check and hands over each token once |
| `components/auth-components/SignInFlow.tsx` | *Continue as …*, email, code and name |
| `components/auth-components/GoogleAuthButton.tsx` | Google's own button, below |
| `lib/validators/emailValidator.ts` | Format, and *Did you mean gmail.com?* |

**The Google button is Google's, not ours.** GIS paints into a plain container and
nothing here wraps or clicks what it paints. Until 2026-09-15 clicks were
forwarded to a hidden one, which broke for some people when Google began serving
it as a cross-origin iframe ([BUG-057](../bugs/fixed_bugs.md#bug-057),
[ADR-018](../decisions/ADR-018-google-renders-and-styles-its-own-button.md)). GIS
says nothing when it paints nothing, so a timeout turns an empty container into
*Google sign-in could not load*.

---

## Design decisions

The choice of codes over passwords, links and passkeys is in ADR-031, and the
cookie, the short JWT and the lack of secret rotation are in ADR-032. Smaller ones:

| Decision | Why | If reverted |
|---|---|---|
| Codes stored as an HMAC keyed with the server secret | There are only a million codes, so a plain hash is reversed in milliseconds | A leaked database gives working codes |
| A new code cancels the last | One live code per address keeps the five tries meaningful | Tries multiply with each resend |
| `login_codes` is keyed by address, not user | No account may exist before the code is accepted | Fake addresses create accounts again |
| Having no session answers 200, not 401 | It is ordinary, and an error would show in every signed-out visitor's console | Noise that hides real failures |
| A failed send is logged and never thrown | An outage must not look different for different addresses | The answer could leak which addresses work |
| A bad Turnstile secret refuses sign-in | It is our mistake, not an outage | A typo silently turns bot protection off |
| The Junk folder hint shows at once | McGill filters the code as spam | Students wait 30 seconds before being told where to look |

---

## Operating it

| Symptom | Likely cause |
|---|---|
| *Sign-in by email is unavailable right now* (503) | `TURNSTILE_SECRET_KEY` missing or wrong. The log says *Turnstile rejected this server's secret key*. Happened 2026-12-28 |
| A code never arrives | Junk first. Then the log for *Failed to send mail*, and SES |
| Changed a secret and nothing happened | Elastic Beanstalk reads parameters at start. Restart the app server |
| Codes appear in the log | `SPRING_MAIL_HOST` is unset, so nothing is sent |

Locally nothing is sent: the code is in the backend log, and
`application-dev.yml` uses Cloudflare's public test key.

---

## Tests

- `EmailCodeSignInIT`, `AuthSessionIT`, `GoogleSignInIT`, `AuthRateLimitIT` and
  `SessionCheckFailureIT` on real PostgreSQL
- `TurnstileVerifierTest`, `GoogleTokenVerifierTest` and `JWTUtilTest`
- `AuthModal.test.tsx` and `auth-context.test.tsx`

Not covered by any test: a real Google sign-in, real mail delivery, and the cookie
across the live domains. Those were checked by hand on the live site.

---

## Known gaps

1. **A failed send is invisible.** `SmtpMailSender` logs it and the person is told
   to check their email (`SmtpMailSender.java:35`). If SES breaks, nobody is alerted.
2. **McGill puts codes in Junk.** Microsoft scored one `SCL:5`, `CAT:SPM` on
   2026-12-28 with authentication passing, so this is reputation or content, not
   setup.
3. **A JWT copied before sign-out works for up to 15 minutes.** The filter checks
   the user, not the session.
4. **No list of signed-in devices and no *sign out everywhere*.** The table
   supports both.
5. **Per-IP limits are in memory**, so they reset on restart and are per instance.
6. **Sign-in does not persist on `*.vercel.app` previews**: the cookie needs the
   site and the API on one parent domain.
7. **An account's address cannot be changed.**
8. **The content security policy blocks Google's button stylesheet**
   (`accounts.google.com/gsi/style`). The button rendered normally on 2026-12-28.
9. **`users.password` and `auth_tokens` are unused.** They stay one release so the
   previous version can be redeployed; a later migration drops them.

Work on these is queued in [`todo.md`](../TODO/todo.md) under *Security*.

---

## Change log

- 2026-12-28 — **Rewritten.** Passwords, reset, confirmation links, `email-status`
  and account lockout are gone. Emailed codes, Turnstile and cookie sessions
  replace them. The earlier versions, covering the password system and its
  2026-08-15 review, are in git history before `2c3a9a9`.
