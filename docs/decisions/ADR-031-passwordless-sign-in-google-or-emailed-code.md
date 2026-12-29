# ADR-031 — Sign-in is passwordless: Google, or a code sent by email

**Status:** Accepted 2026-12-27 by Arpan
**Date:** 2026-12-27
**Decided in:** [spec](../specs/2026-12-27-passwordless-sign-in.md). Arpan chose this direction in session.
**Implemented in:** `2c3a9a9` (PR #111)

## Context

Anyone can sign up with an address they do not own. `register` saves the
account, mails a link and returns a session without waiting for it
(`AuthenticationService.java:120-139`). The switch that refuses unconfirmed
accounts is off, and covers `login` only (`:94`).

The same gap allows a takeover. A stranger registers someone's address with
their own password; when the owner later uses Google, `googleSignIn` finds that
account by email (`:159`) and signs them into it, and the stranger's password
still works. [BUG-067](../bugs/fixed_bugs.md#bug-067) is a third effect.

## Options considered

### A. Keep passwords, and require a confirmed address

The smallest change, and a saved password is the fastest way back in. Rejected:
people invent a password and still confirm their email, and reset, lockout and
hashing all stay.

### B. An emailed code or Google, no password — chosen

One path for new and returning people. The code proves the address every time,
so fake addresses and the takeover both end.

### C. An emailed link instead of a code

Rejected. A link opens in whichever browser the mail app picks, and mail
scanners can open it first and use it up.

### D. Codes, plus an optional password

What [Nielsen Norman Group](https://www.nngroup.com/articles/passwordless-accounts/)
recommends, because saved passwords can beat codes on speed. Rejected: it keeps
every cost of A. The long session in
[ADR-032](ADR-032-session-in-an-httponly-cookie.md) answers the speed problem,
and passkeys are the better later addition.

### Against bots: Cloudflare Turnstile — chosen

Free for up to 20 widgets with no request cap, and needs no DNS move. It says a
visitor is probably human and **nothing about the email address**. Rejected:
reCAPTCHA (a small free allowance), hCaptcha (visible puzzles), ALTCHA (one more
service to run), and paid mailbox checks (a guess, where the code is proof).

## Decision

Remove passwords. People sign in with Google or a 6-digit emailed code, and no
account exists until the code is accepted. Turnstile guards every code request.
Platform admins use Google only.

## Consequences

- Password reset, confirmation links, `email-status` and per-account lockout go.
- Sign-in no longer reveals who has an account: every address gets a code.
- **Email becomes critical.** If SES is down, only Google and existing sessions
  work. SES must be live in production before this merges to `main`.
- Codes can be phished. NIST SP 800-63B-4 does not accept email for out-of-band
  authentication. Accepted for students, and the reason admins need Google.
- No independent study comparing codes and passwords directly was found, so the
  user-experience case is a judgement.

## Revisit when

- Codes arrive late or not at all often enough that people complain.
- Passkeys are wanted.
- CampusVibe handles payments, or a university requires a formal assurance level.
