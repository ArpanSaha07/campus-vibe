# Connecting SES

**Code as of:** `63b9fa1` — re-read `mail/`, `security/ratelimit/` and the mail properties on 2026-12-28, when emailed sign-in codes went live · **Account read:** 2026-12-28, read-only
**State:** ✅ connected 2026-12-28. Codes arrive at Gmail and McGill, though McGill files them as Junk. Kept as the record, and as the steps for rotating credentials.
**Decision:** send over SMTP with SES SMTP credentials — [ADR-013](../decisions/ADR-013-ses-mail-over-smtp-credentials.md) (Proposed)
**Related:** the mail items in [`todo.md`](../TODO/todo.md) · [ADR-006](../decisions/ADR-006-official-email-verified-only-by-round-trip.md), whose round trip can now be built

**Legend.** **Arpan · console** — an AWS or DNS change, _ask first_ under
[`rules/aws-handling.md`](../../.claude/rules/aws-handling.md) · **Code unit** — a repo
change, started with `/start` · **Check** — read-only.

Every command assumes `export AWS_PROFILE=campusvibe-admin AWS_REGION=ca-central-1`.

---

## Where it stands

Read 2026-12-28.

| | State |
|---|---|
| Account | Production access, 50,000 messages a day, 14 a second |
| Identity | `campusvibe-mcgill.com`, DKIM `SUCCESS`, MAIL FROM `bounce.` `SUCCESS` |
| DNS | Namecheap, Mail Settings on **Custom MX** (§2) |
| DMARC | `p=none`, reports to Arpan |
| Application | Sends over SMTP from `no-reply@campusvibe-mcgill.com` |

## Already done

- [x] SMTP delivery with authentication and STARTTLS is already supported — `MailConfig` switches to `SmtpMailSender` when `spring.mail.host` is set (`application.yml`, `spring.mail.properties`)
- [x] The mail health indicator is off, so an SES outage cannot fail `/actuator/health` and pull the instance out of the load balancer

---

## 0. Code gates before production mail — Code unit

- [x] **Limit how much mail a stranger can trigger.** `forgot-password` is gone
      ([ADR-031](../decisions/ADR-031-passwordless-sign-in-google-or-emailed-code.md)). A code request needs Turnstile,
      and is limited to 5 an hour per address (`AuthProperties.java`) and 20 a
      minute per IP (`application.yml:137`). The IP is read by `ClientIpResolver`
      from the right of `X-Forwarded-For`; that is unproved through CloudFront
      until the forged-header test in [`todo.md`](../TODO/todo.md) runs.
- [x] Send sign-in codes after the transaction commits, not inside it.
- [ ] Do the same for club mail. `ClubAdminService` and `ClubOwnershipService`
      still send inside theirs.
- [ ] Make a failed send visible beyond one log line.

## 1. Domain identity and DKIM — Arpan · console and Namecheap

- [x] **SES (ca-central-1) → Configuration → Identities → Create identity →
      Domain → `campusvibe-mcgill.com` → Easy DKIM, RSA_2048_BIT → Create identity.**
      SES shows three CNAME records.
- [x] **Namecheap → Domain List → campusvibe-mcgill.com → Advanced DNS → Add New
      Record → CNAME**, three times. Host is the name SES shows _without_
      `.campusvibe-mcgill.com` — for example `abcd1234._domainkey`. Value is
      `abcd1234.dkim.amazonses.com`.
- [x] Do not remove the root MX or SPF records; they carry Private Email (§2).

**Verify** — minutes to a few hours:

```bash
aws sesv2 get-email-identity --email-identity campusvibe-mcgill.com \
  --query '{Sending:VerifiedForSendingStatus,Dkim:DkimAttributes.Status}'   # true, SUCCESS
```

## 2. Custom MAIL FROM on `bounce.` — Arpan · console and Namecheap

Recommended, not required. It makes SPF align with your own domain instead of
`amazonses.com`. **Use `bounce.`, not `mail.`** — `mail.campusvibe-mcgill.com`
already resolves to Private Email.

- [x] **Namecheap → Advanced DNS**, first:
  - MX record, Host `bounce`, Value `feedback-smtp.ca-central-1.amazonses.com`, priority 10
  - TXT record, Host `bounce`, Value `v=spf1 include:amazonses.com ~all`
- [x] **SES → Identities → `campusvibe-mcgill.com` → Custom MAIL FROM domain →
      Edit → `bounce`**, behaviour on MX failure **Use default MAIL FROM domain** →
      Save.

**Adding the MX row meant switching Mail Settings from Private Email to Custom
MX, and Private Email's records are no longer automatic.** Namecheap dropped its
hidden ones, so these were added back by hand and must stay:

| Type | Host | Value |
|---|---|---|
| MX, priority 10 | `@` | `mx1.privateemail.com` and `mx2.privateemail.com` |
| TXT | `@` | `v=spf1 include:spf.privateemail.com ~all` |
| CNAME | `autoconfig`, `autodiscover` | `privateemail.com` |
| SRV | `_autodiscover._tcp` | `0 0 443 autodiscover.privateemail.com` |

The root SPF record had already gone when the `bounce` TXT record was added, before
the switch. **Read the published records before and after any change here**, since
the dashboard does not list the automatic ones. No mailbox exists on the domain
yet; the records are there for when one does.

## 3. DMARC — Arpan · Namecheap

- [x] TXT record, Host `_dmarc`, Value
      `v=DMARC1; p=none; rua=mailto:<a mailbox you actually read>`

Start at `p=none`: it only reports, so it cannot block Private Email mail while
you learn what the reports say. Tighten to `quarantine` once they are clean.

## 4. A test recipient for the sandbox — Arpan · console

Not needed: production access (§5) came first.

## 5. Request production access — Arpan · console · start early

- [x] **SES → Account dashboard → Request production access**: mail type
      **Transactional**; website `https://www.campusvibe-mcgill.com`; use case, in
      your own words — account verification and password-reset mail for a student
      event platform, sent only to addresses users registered with, with bounces and
      complaints suppressed at the account level.
- [x] Expect about a day, and possibly a follow-up question.

**Verify:**

```bash
aws sesv2 get-account --query ProductionAccessEnabled      # true
```

## 6. Bounces and complaints — Check

- [x] Account-level suppression covers both bounces and complaints:
  ```bash
  aws sesv2 get-account --query SuppressionAttributes.SuppressedReasons   # BOUNCE, COMPLAINT
  ```
  If either is missing: **SES → Configuration → Suppression list → Edit**. SES
  pauses an account whose bounce or complaint rate climbs, and codes sent to
  mistyped addresses bounce.

## 7. SMTP credentials — Arpan · console only

**Why only Arpan.** SES SMTP credentials are an IAM user access key.
[ADR-013](../decisions/ADR-013-ses-mail-over-smtp-credentials.md) makes this one
narrow exception to the no-access-keys rule, and a session never creates them —
the guard hook refuses `iam create-access-key` anyway.

- [x] **SES → SMTP settings → Create SMTP credentials** → keep the suggested
      user name → **Create user** → download the credentials once. They cannot be
      shown again.
- [x] Narrow the user. **IAM → Users → that user → Permissions** → remove
      `AmazonSesSendingAccess` → **Add permissions → Create inline policy → JSON**:
  ```json
  {
    "Version": "2012-10-17",
    "Statement": [
      {
        "Effect": "Allow",
        "Action": "ses:SendRawEmail",
        "Resource": "arn:aws:ses:ca-central-1:<account-id>:identity/campusvibe-mcgill.com"
      }
    ]
  }
  ```
  If a sandbox test send fails with an access-denied error, add the verified
  test address's identity ARN to `Resource` until production access lands.
- [x] Store the credentials in a password manager and in two Elastic Beanstalk
      properties. Nowhere else — not a file, not a chat, not `.claude/`.

**Rotation:** create new SMTP credentials, update the two properties, then
delete the old access key from the IAM user.

## 8. Properties — Arpan · console

Elastic Beanstalk keeps these as SSM parameters and **reads them only at start**:
after changing one, restart the app server.

| Property               | Value                                   | Notes                                                                        |
| ---------------------- | --------------------------------------- | ---------------------------------------------------------------------------- |
| `SPRING_MAIL_HOST`     | `email-smtp.ca-central-1.amazonaws.com` | Setting it is what switches the app from logging mail to sending it          |
| `SPRING_MAIL_PORT`     | `587`                                   | STARTTLS, already enabled in `application.yml`                               |
| `SPRING_MAIL_USERNAME` | the SMTP user name                      | From §7                                                                      |
| `SPRING_MAIL_PASSWORD` | **secret** — the SMTP password          | From §7                                                                      |
| `MAIL_FROM`            | `no-reply@campusvibe-mcgill.com`        | Must be at the verified domain; the default `campusvibe.local` sends nothing |
| `APP_BASE_URL`         | `https://www.campusvibe-mcgill.com`     | Set in the Elastic Beanstalk pass; links in mail point here                  |

## 9. Verify — Check

Done 2026-12-28.

- [x] The container log shows `Mail: SMTP delivery enabled, from no-reply@campusvibe-mcgill.com`
- [x] A sign-in code arrives at a Gmail and a McGill address
- [x] In Gmail's *Show original*, SPF, DKIM and DMARC pass and `Return-Path` ends in `bounce.campusvibe-mcgill.com`
- [x] A club invitation and an ownership transfer work, tested by Arpan
- [x] The send is counted:
  ```bash
  aws sesv2 get-account --query SendQuota.SentLast24Hours
  ```
- [x] The environment is healthy

**McGill files codes as Junk.** Microsoft answered `compauth=pass reason=100`, so
it accepts the sender, but scored the message `SCL:5`, `CAT:SPM`: ordinary spam,
not phishing. The likely causes are a new domain with no reputation, a very short
message and shared SES addresses. The sign-in window says to check Junk. What
could fix it for everyone is McGill IT allowing the domain.

---

## Later — not needed to connect

- [ ] Bounce and complaint notifications to SNS, when someone will read them
- [ ] The club official-email verification round trip — [ADR-006](../decisions/ADR-006-official-email-verified-only-by-round-trip.md)'s trigger, SES landing, has now happened
- [ ] Reconsider the SES API through the instance role — ADR-013's revisit triggers

## Appendix — how this was read

```bash
aws sesv2 get-account
aws sesv2 list-email-identities
aws sesv2 list-configuration-sets
nslookup -type=NS campusvibe-mcgill.com
nslookup -type=MX campusvibe-mcgill.com
nslookup -type=TXT campusvibe-mcgill.com
nslookup -type=TXT _dmarc.campusvibe-mcgill.com
nslookup mail.campusvibe-mcgill.com
```
