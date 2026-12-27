---
description: The CampusVibe AWS account — what a session may do unasked, what needs Arpan, and the shape of what is already deployed
paths:
  - "infra/terraform/**"
  - "backend/src/main/java/com/campusvibe/s3/**"
  - "backend/src/main/resources/application-prod.yml"
  - "docker/Dockerrun.aws.json"
  - "docker/EB-DEPLOYMENT.md"
  - "docs/architecture/aws-deployment.md"
  - "docs/architecture/CampusVibe_AWS_Deployment_Guide.md"
---

# AWS

## Getting in

Profile `campusvibe-admin`, region `ca-central-1`, IAM Identity Center SSO with
temporary credentials, pinned as `env.AWS_PROFILE` in Arpan's gitignored
`.claude/settings.local.json` so every tool call carries it. A clone without
that file has no pin, so `guard-aws.mjs` refuses any `aws` call that names no
profile. Do not rely
on a profile exported in a terminal — that does not reach a tool shell — and
never fall back to `default`, which holds a dead static key and fails
`InvalidClientTokenId`. Confirm with `aws sts get-caller-identity` before the
first write of a session.

**Terraform cannot use `campusvibe-admin` on Arpan's machine.**
`~/.aws/credentials` holds a dead static key under the same name, and
Terraform's Go SDK takes it over the SSO profile in `~/.aws/config`, failing
`InvalidClientTokenId` while the `aws` CLI with the same profile works. Run
Terraform with `AWS_PROFILE=AdministratorAccess-<account>`, the same SSO role
with no static key, until Arpan deletes that credentials section. A `!` command
does not reliably carry the session's pinned `AWS_PROFILE` either: name the
profile in the command. Found 2026-11-29, first Terraform apply.

Never request, create, display, store or commit AWS access keys.

**One named exception —
[ADR-013](../../docs/decisions/ADR-013-ses-mail-over-smtp-credentials.md):** the
SES SMTP credentials production mail is sent with. Arpan creates them in the SES
console, never a session; the IAM user may only `ses:SendRawEmail` on the
`campusvibe-mcgill.com` identity; the values live in two Elastic Beanstalk
properties and nowhere else. It is not a precedent for any other key.

**Three ways in, one rulebook.** The AWS CLI, the aws-core MCP tool
`aws___run_script`, which runs arbitrary boto3 and never passes through Bash,
and Terraform (`infra/terraform/`), which calls AWS through its own SDK.
Everything below binds to all three. A Terraform apply is an infrastructure
change like any other: a session plans, Arpan reads the plan and applies
([ADR-027](../../docs/decisions/ADR-027-infrastructure-as-code-with-terraform.md)).

## What is already there

- **Production is running** — confirmed by Arpan and read from the account
  2026-11-29: `campusvibe-prod-db` is `available`, `CampusVibe-Backend-Prod` is
  Green, and the EventBridge schedule `campusvibe-stop-rds-daily` (role
  `CampusVibe-Scheduler-StopRDS`, stop-only, 03:00 Toronto) is **DISABLED**.
  Keep it disabled while production runs, or it stops the live database.
  Production has been paused twice to cut cost (2026-10-01 and 2026-11-07):
  Auto Scaling group at 0/0/0, RDS stopped, the environment Grey and the API a
  CloudFront 504 after about 30 s — expected while paused, not a bug. A stopped
  RDS starts itself after 7 days, which is what the schedule is for. Pause,
  resume and checks:
  [`pausing-production.md`](../../docs/architecture/pausing-production.md).
- **What Terraform manages, since 2026-11-29:** `campusvibe-prod-media` and its
  public access block, ownership controls and encryption, all tagged
  `ManagedBy=Terraform` (`infra/terraform/s3.tf`). **Change those in code, never
  in the console** — a console edit is drift the next apply reverts. Everything
  else below is still hand-managed. State is in `campusvibe-tfstate-<account>`
  (versioned, private, SSE-S3, `ManagedBy=Manual` on purpose: a state cannot
  hold its own bucket); its name lives only in the gitignored `backend.hcl`.
  Never import what Elastic Beanstalk creates (its service bucket, its instance
  security group, its Elastic IP) — its own CloudFormation stack owns them.
- **`campusvibe-prod-media`** — the media bucket, currently empty. Public access
  blocked on all four, `BucketOwnerEnforced`, SSE-S3 with bucket keys, no
  bucket policy, and **no CORS rule** — the `GET,PUT` one was deleted
  2026-09-12, since no browser ever calls the bucket (ADR-010); do not put one
  back for anything that streams through the API. **No versioning and no
  lifecycle**, so an overwritten key is gone — which is what gives BUG-039 its
  edge.
- **`elasticbeanstalk-ca-central-1-<account>`** — created and owned by Elastic
  Beanstalk. Read it if you must; never write to it. **One writer is not a
  session:** the deploy role `CampusVibe-GitHub-Deploy-Backend` may write under
  `github-deploys/`, where CI uploads bundles (ADR-028, Arpan 2026-12-05), and
  Elastic Beanstalk's own `_runtime/` folders for this environment and
  application, because it works there with the caller's permissions. The exact
  policy is in `connecting-github-oidc.md`. Widening it is an IAM change, so
  Arpan's.
- **`CampusVibe-Backend-Prod`** on Elastic Beanstalk, whose EC2 role carries an
  inline grant (`CampusVibe-S3-Media-Access`) of
  `GetObject`/`PutObject`/`DeleteObject` on `campusvibe-prod-media/*`, and
  `ListBucket` on the bucket itself, and nothing wider. **`ListBucket` is
  load-bearing even though no code lists:** without it S3 answers a missing
  key with 403 AccessDenied rather than NoSuchKey, `S3Service.getObject`
  catches only `NoSuchKeyException`, and the read becomes a 500. S3Mock checks
  no permissions, so no test shows it. Added 2026-09-12. An unattached
  duplicate, `CampusVibeProdMediaS3Access`, still exists; deleting it is
  Arpan's. The environment proxies through **nginx**, whose 1 MB default body
  limit sits under the 5 MB upload cap. `deploy/eb/.platform/nginx/conf.d/`
  raises it to `10M` from 2026-09-12 — **proved in production 2026-09-15** by a
  1.7 MB upload, never provable by a local test.
- **The backend reads one variable, `AWS_S3_BUCKET`**, and it has no default —
  an environment that does not set it fails to start (ADR-012, BUG-051).
  `AWS_REGION` defaults to `ca-central-1`, where the bucket actually is. The
  `CampusVibe-Backend-Prod` environment **sets both, since 2026-09-12**, and the
  never-read `S3_BUCKET_NAME` is gone. The first deployed upload landed
  2026-09-15, which closed BUG-051.
- **Outside production nothing talks to AWS at all.** `AWS_S3_ENDPOINT` points
  the same real `S3Client` at S3Mock locally and in CI (ADR-026); production
  leaves it unset and resolves the instance role. There is no mock flag any
  more.
- **`campusvibe-prod-db`** — PostgreSQL **18.3**, private, TLS forced,
  deletion protection on. Its master password is **self-managed since
  2026-09-14** — the RDS-managed one rotated weekly and would have killed the
  copy in the Elastic Beanstalk property — and `campusvibe-database-sg` admits
  only the environment's instance group; the personal `/32` was revoked the same
  day.
- **The Elastic Beanstalk environment is a single instance behind CloudFront
  since 2026-11-07** ([ADR-017](../../docs/decisions/ADR-017-api-https-through-cloudfront-not-a-load-balancer.md));
  the load balancer is gone. `https://api.campusvibe-mcgill.com` is a CNAME at
  Namecheap to distribution `E2T616L10NJZG8` (`d3rljfrq954zy0.cloudfront.net`):
  the `us-east-1` ACM certificate, HTTP redirected to HTTPS at the edge, caching
  off, origin the environment CNAME over HTTP on port 80 with a 60 s read
  timeout. Secrets are environment properties Arpan types in the console; the
  bootstrap admin switch is off.
- **`3.97.216.208` is the instance's Elastic IP** and the environment CNAME
  resolves to it — CloudFront's origin. Elastic Beanstalk allocated it; it stays
  allocated while paused (~$3.65 a month). Never release it.
- **Port 80 on `sg-0e9453ad8fbde508e` admits only the CloudFront origin-facing
  prefix list `pl-38a64351`** — a manual rule, drift Elastic Beanstalk does not
  know about. After any environment configuration update, check the group: if
  `0.0.0.0/0` on port 80 is back, the origin is open to the world again. The
  database group admits this same group id, which survived the switch.
- **A CloudFront 502 or 504 is the origin, not CloudFront**: the instance is
  down, paused, booting or slower than 60 s. Read the container log. **A browser
  that says Failed to fetch while `curl` works** held a pre-switch DNS answer
  for `api`; `chrome://net-internals/#dns` clears it.
- **Production CORS admits only the live frontend.** A preflight from
  `localhost:3000` against production answers 403 by design.
- **Going back to a load balancer** is ADR-017's rollback, and brings BUG-054
  back with it: keep `ELBSubnets` matching the Auto Scaling group's subnets.
- **Reopen ADR-017 when** a second instance is needed (rate limits move out of
  memory first) · deploy downtime becomes visible to users · traffic nears
  CloudFront's free tier (10 million requests or 1 TB a month) · a review
  requires an encrypted origin leg.
- **The `ca-central-1` certificate was deleted 2026-11-07**; the only one left
  is CloudFront's in `us-east-1`. Its DNS validation CNAME at Namecheap,
  `_87eb87b1…api`, is what lets ACM renew it — never remove that record. The
  environment's `aws:elbv2:listener:443 SSLCertificateArns` option still names
  the deleted ARN: harmless on a single instance, but ADR-017's rollback to a
  load balancer fails until a new `ca-central-1` certificate replaces it.
- **Read the container log with `logs get-log-events`**, the stream named by
  instance id, under
  `/aws/elasticbeanstalk/CampusVibe-Backend-Prod/var/log/eb-docker/containers/eb-current-app/stdouterr.log`.
  The guard hook refuses `logs tail`; set `MSYS_NO_PATHCONV=1` in Git Bash.
- **SES is in the sandbox** with no verified identity.
- **What is left to connect, service by service:**
  [`connecting-rds.md`](../../docs/architecture/connecting-rds.md),
  [`connecting-elastic-beanstalk.md`](../../docs/architecture/connecting-elastic-beanstalk.md),
  [`connecting-s3.md`](../../docs/architecture/connecting-s3.md),
  [`connecting-ses.md`](../../docs/architecture/connecting-ses.md).

## Free — no approval

Read-only inspection: describe, list, get, logs, metrics, configuration.

Two carve-outs, because this repository is public:

- **Never read a secret value.** Names and ARNs yes;
  `secretsmanager get-secret-value` and `ssm get-parameter --with-decryption` no.
- **`elasticbeanstalk describe-configuration-settings` returns environment
  variables in plaintext.** Query `OptionName`, not `Value`.

## S3 — creating and writing is allowed

A session may create buckets and write objects without asking. A new bucket
matches the `campusvibe-prod-media` baseline: `ca-central-1`, all four public
access blocks on, `BucketOwnerEnforced`, SSE-S3 by default, tagged `Project`,
`Environment` and `ManagedBy`. Deleting a bucket or an object is still Arpan's.

## Ask first

Before anything that creates, modifies or deletes other infrastructure, say:
what changes, why, the cost, the security effect, and the exact command.

Explicit approval for: deleting any resource · terminating EC2 · deleting RDS ·
deleting S3 buckets or objects · IAM permissions · VPC networking · security
groups · replacing the Elastic Beanstalk environment · production environment
variables · backups and snapshots.

## Spend

**No new billable resource without approval** — S3 buckets are the one carve-out
above. Name the monthly cost when proposing one. Volunteering a cheaper shape,
or flagging spend that is not earning its keep, is welcome unprompted.

## Never

- Disable a security control to make a deployment work.
- Make RDS publicly accessible unless explicitly told to.
- Print a secret value into chat, into a file under `.claude/` or `docs/`,
  or into a commit. This repository is public and both folders are committed.

## Enforced, not just written

`scripts/hooks/guard-aws.mjs` runs before every Bash call and every
`aws___run_script`, and refuses anything outside the allowlist above. It fails
closed: a service or verb it does not recognise is blocked, not waved through.
A refusal is a stop-and-ask, never a thing to work around — once Arpan has
approved the operation, `CAMPUSVIBE_ALLOW_AWS_WRITE=1` is the way through.
**The hook reads that from its own process environment**, the one Claude Code
was started in (`guard-aws.mjs:348`), so prefixing it to a command changes
nothing. For a one-off approved write, hand Arpan the exact command to run with
`!` rather than asking him to restart with the bypass on for the whole session.
**The S3 carve-out covers creating and configuring, not deleting:** every
`delete-*` is refused, `delete-bucket-cors` included, which matches *deleting
is still Arpan's* above.
**Terraform:** `fmt`, `init`, `validate`, `plan`, `show`, `output`, `providers`,
`graph`, `get`, `state list` and `state show` are free. `apply`, `destroy`,
`import`, `refresh`, `test`, `taint`, `force-unlock`, every other `state`
verb and `init -migrate-state` are refused, and so are `state pull`,
`show -json` and `output -json`/`-raw`, which print sensitive values
unmasked. **The hook watches Bash only — a `PowerShell` tool call is never
judged**, `aws` or `terraform` alike. Never use that to get past a refusal;
the fix is queued in `todo.md`.
**The hook splits a command on `|`, `;`, `&&`, newlines and `$(` even inside
quotes, on purpose** (`guard-aws.mjs`, `segments`): a quote-aware split let
`bash -c 'true; terraform apply'` and `echo "$(terraform apply)"` through, and
a case-sensitive match missed `Terraform.exe apply`, which Windows runs. Three
test cases hold that. The cost is false refusals: a quoted `grep` pattern like
`"x|terraform fmt"`, or a heredoc whose prose has a line starting with
`terraform`, is judged as a terraform command. Rephrase the pattern, or put the
text in a file and run the file. Found 2026-11-29, Terraform CI unit.
`AWS_PROFILE` is pinned for every tool call in `.claude/settings.local.json`,
which is gitignored and exists only on Arpan's machine.

An infrastructure change is recorded in
[`docs/architecture/aws-deployment.md`](../../docs/architecture/aws-deployment.md),
and, for a Terraform-managed resource, in Git. `terraform plan` is the drift
check for those; for every hand-managed resource, nothing tracks the drift.
