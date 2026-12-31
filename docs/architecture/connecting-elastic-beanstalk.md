# Connecting Elastic Beanstalk

**Code as of:** `e81df9e` — scheduled refresh 2026-12-03, re-stamped without a content change: `git diff ef35366..e81df9e` over this doc's mapped paths is empty, because that range touched only `.github/workflows/delete-staleness-branch.yml`, `.claude/CLAUDE.md` and docs. Before that, `ef35366` — re-stamped 2026-11-30 without a content change: `git diff 0edfd4b..ef35366` over this doc's mapped paths is empty, because PR #92 (Terraform) touched only `infra/`, the workflows, `verify.mjs`, the AWS guard and docs. Before that, `0edfd4b` (scheduled refresh 2026-11-30: `git diff 0f4e1df..0edfd4b` over the mapped paths (`deploy/eb/`, `package-eb.mjs`, `application-prod.yml`, `CorsConfig.java`, `bootstrap/`, `docker/EB-DEPLOYMENT.md`) is empty, so nothing this runbook describes changed; re-stamped only. Before that, `0f4e1df`, scheduled refresh 2026-11-26: re-read `11c9993..0f4e1df` of the mapped paths; only `docker/EB-DEPLOYMENT.md` changed, its runbook path and the planner `OPENAI_*` rows §4 already names) · **Account read:** 2026-09-15 · **Changed:** 2026-09-14/15 — §0 (partly), §1, §2, §4, §5 and §6 done; see the note below
**Order:** 2 of 4 — after [`connecting-rds.md`](connecting-rds.md) §1–§5. The S3 and SES properties from [`connecting-s3.md`](connecting-s3.md) and [`connecting-ses.md`](connecting-ses.md) go in the same property pass.
**Related:** guide §12–§19 in [`CampusVibe_AWS_Deployment_Guide.md`](CampusVibe_AWS_Deployment_Guide.md) · packaging in [`aws-deployment.md`](aws-deployment.md) · property reference in [`docker/EB-DEPLOYMENT.md`](../../docker/EB-DEPLOYMENT.md)

**Legend.** **Arpan · console** — an AWS change, *ask first* under
[`rules/aws-handling.md`](../../.claude/rules/aws-handling.md) · **Code unit** — a repo
change, started with `/start` · **Check** — read-only.

Every command assumes `export AWS_PROFILE=campusvibe-admin AWS_REGION=ca-central-1`.

---

> **2026-11-07 — the load balancer is gone ([ADR-017](../decisions/ADR-017-api-https-through-cloudfront-not-a-load-balancer.md)).**
> The environment is a **single instance** (Elastic IP `3.97.216.208`) behind
> CloudFront distribution `E2T616L10NJZG8`, which terminates HTTPS for
> `api.campusvibe-mcgill.com` with the `us-east-1` certificate and redirects
> HTTP at the edge. So:
> - **§1** health check: no target group any more; Elastic Beanstalk's enhanced
>   health is what reports.
> - **§2** HTTPS on the load balancer and **§3** the bundle redirect are
>   **superseded** — kept below as history. The `ca-central-1` certificate is
>   attached to nothing.
> - **Port 80** on the instance group admits only CloudFront's prefix list
>   `pl-38a64351`, a manual rule ([`rules/aws-handling.md`](../../.claude/rules/aws-handling.md)).
> - **`AUTH_RATE_LIMIT_TRUST_XFF=true`** still holds: CloudFront and nginx
>   each append, which `trusted-proxy-hops: 2` counts from the right.
> - Every `elbv2` command below now returns nothing.
>
> Pause, resume and checks: [`pausing-production.md`](pausing-production.md).

> **2026-09-15 — deployed. The table below is the 2026-09-12 reading, kept as history.**
> What changed, every write run by Arpan:
> - **§0:** capped at one instance and the database `/32` revoked. The two *idle Elastic IPs* are the load balancer's own addresses — **do not release them**. The two unused role policies are still attached.
> - **§1:** health check on `/actuator/health`.
> - **§2:** certificate issued, 443 listener on `ELBSecurityPolicy-TLS13-1-2-2021-06`, `api` CNAME at Namecheap.
> - **§3:** still open. Port 80 answers plain HTTP.
> - **§4:** every required property set, the five unread ones removed.
> - **§5:** version `campusvibe-backend-20260915-010151-67ce188`, packaged with `--skip-build` because the script could not spawn Maven from Git Bash.
> - **§6:** passed — health `UP`, clubs and events 200, `users/me` 403 without a token (not the 401 this runbook predicted), CORS for both origins, the admin bootstrapped and switched off, a photo upload.
> - **§7:** Vercel set and redeployed.
>
> **Found on the way:** the first deploy was healthy and 503'd, because the instance-cap change recreated the Auto Scaling group and the instance landed in `ca-central-1d`, outside the load balancer's zones. `ELBSubnets` now spans all three default subnets — [BUG-054](../bugs/fixed_bugs.md#bug-054).

## Where it stands

| | Account, 2026-09-12 | |
|---|---|---|
| Environment | `CampusVibe-Backend-Prod` in application `CampusVibe`, Docker on Amazon Linux 2023 v4.13.7, Green | ✅ |
| What it runs | **The sample application.** No CampusVibe version has ever been deployed | §5 |
| Topology | **Load balanced**: an Application Load Balancer, auto scaling 1 to 2, one t3.small | Kept, decided 2026-09-12 |
| Listener | **HTTP on 80 only** — no certificate | ⚠ §2 |
| Health check | Target group checks **`/`** for a 200 | ⚠ §1 — CampusVibe answers 401 there |
| Instance role | `CampusVibe-ElasticBeanstalk-EC2Role`: WebTier, **WorkerTier**, **MulticontainerDocker**, and the inline S3 grant | ⚠ §0 |
| Properties set | `AWS_REGION AWS_S3_BUCKET DB_HOST DB_NAME DB_PORT DB_USERNAME FRONTEND_URL SPRING_PROFILES_ACTIVE` — `AWS_S3_BUCKET` replaced `S3_BUCKET_NAME` 2026-09-12 | ⚠ §4 — five are read by nothing, and the database and JWT ones are missing |
| Proxy | **nginx**, default request body limit **1 MB** — under the 5 MB upload cap | ✅ in the bundle from 2026-09-12 (§3); takes effect on the first deploy |
| Logs | Streamed to CloudWatch, 7-day retention | ✅ |
| Loose ends | **Two Elastic IP addresses associated with nothing**, still billed | ⚠ §0 |
| Domain | `api.campusvibe-mcgill.com` does not resolve; DNS is at Namecheap | §2 |

**Current code cannot boot here as configured**: `JWT_SECRET`,
`SPRING_DATASOURCE_PASSWORD` and `AWS_S3_BUCKET` have no default and none is
set.

## Already done

- [x] Environment on Docker / Amazon Linux 2023, in the same VPC as RDS
- [x] Instance role with the S3 media grant; IMDSv2 required
- [x] CloudWatch log streaming and enhanced health
- [x] Production image and bundle script — `deploy/eb/Dockerfile`, `scripts/package-eb.mjs`
- [x] Budget alerts

---

## 0. Cleanup and cost — Arpan · console

- [ ] **Release the two idle Elastic IPs.** **EC2 → Elastic IPs** → select each
  address with no associated instance → **Actions → Release Elastic IP
  addresses**. Neither is attached to anything; both are billed while idle.
- [ ] **Detach the policies this environment never uses.** **IAM → Roles →
  `CampusVibe-ElasticBeanstalk-EC2Role` → Permissions** → remove
  `AWSElasticBeanstalkWorkerTier` and `AWSElasticBeanstalkMulticontainerDocker`.
  Keep `AWSElasticBeanstalkWebTier` and `CampusVibe-S3-Media-Access`. This is a
  single-container web environment; guide §9 asks for least privilege.
- [ ] **Cap the environment at one instance.** **Elastic Beanstalk → Configuration →
  Instance traffic and scaling → Capacity → Max instances: 1**. Login and search
  rate limits are counted per instance, so a second instance silently doubles
  every limit.

**Rough monthly cost, ca-central-1** — approximate; confirm in the AWS Pricing
Calculator before relying on it:

| Item | About |
|---|---|
| Application Load Balancer, low traffic, including its public IPv4 addresses | $25–30 |
| t3.small instance, plus its public IPv4 address | $20 |
| RDS db.t4g.micro and 20 GB storage | $17 |
| S3, SES, CloudWatch at this scale | under $2 |
| Two idle Elastic IPs, until released | $7 |

That lands above the $50 budget once the idle addresses are gone. The load
balancer was kept knowingly on 2026-09-12; the instance size is the next lever
if the bill needs to come down.

## 1. Fix the health check before the first real deploy — Arpan · console

**Why.** The target group asks `/` for a 200. The sample app answers; CampusVibe
answers 401, because everything outside the public matchers requires a token.
The first real deploy would be marked unhealthy and fail. `/actuator/health` is
a public GET (`SecurityFilterChainConfig.java:90`) exposing only `health` and
`info` (`application.yml:37-41`).

- [ ] **Elastic Beanstalk → Configuration → Instance traffic and scaling →
  Processes → default → Actions → Edit → Health check path:
  `/actuator/health`**, HTTP code 200 → **Save → Apply**.

**Verify:**
```bash
aws elbv2 describe-target-groups \
  --query 'TargetGroups[?starts_with(TargetGroupName,`awseb`)].HealthCheckPath'
```

## 2. HTTPS for `api.campusvibe-mcgill.com` — Arpan · console

**Decided 2026-09-12:** keep the load balancer and terminate TLS on it with a
free ACM certificate. This replaces the single-instance-behind-Cloudflare plan
in `aws-deployment.md`; DNS stays at Namecheap.

- [ ] **Certificate Manager (region ca-central-1 — it must match the load
  balancer) → Request → Request a public certificate →
  `api.campusvibe-mcgill.com` → DNS validation → Request.**
- [ ] **Namecheap → Domain List → campusvibe-mcgill.com → Advanced DNS → Add New
  Record → CNAME.** Host is the record name ACM shows *without*
  `.campusvibe-mcgill.com.` — for example `_1a2b3c.api`. Value is ACM's value.
  Leave the record in place afterwards: ACM re-validates with it at renewal.
- [ ] Wait for the certificate status **Issued**.
- [ ] **Elastic Beanstalk → Configuration → Instance traffic and scaling →
  Listeners → Add listener**: port **443**, protocol **HTTPS**, the new
  certificate, SSL policy `ELBSecurityPolicy-TLS13-1-2-2021-06`, default process →
  **Save → Apply**. Elastic Beanstalk opens 443 on the load balancer's group.
- [ ] **Namecheap → Add New Record → CNAME**: Host `api`, Value
  `campusvibe-api-prod.ca-central-1.elasticbeanstalk.com`.

**Verify:**
```bash
nslookup api.campusvibe-mcgill.com
curl -sS -o /dev/null -w '%{http_code}\n' https://api.campusvibe-mcgill.com/actuator/health
```

## 3. Redirect HTTP to HTTPS — Code unit

**Why.** Guide §18 forbids running on plain HTTP. Elastic Beanstalk's listener
settings offer no redirect action, and editing the listener in the EC2 console
is overwritten by the next Elastic Beanstalk configuration update, so the
redirect has to ship inside the bundle.

- [ ] Add `deploy/eb/.ebextensions/https-redirect.config`, replacing the port 80
  listener's default action with a redirect — the pattern AWS documents for
  Elastic Beanstalk; confirm it on the first deploy that carries it:
  ```yaml
  Resources:
    AWSEBV2LoadBalancerListener:
      Type: AWS::ElasticLoadBalancingV2::Listener
      Properties:
        LoadBalancerArn:
          Ref: AWSEBV2LoadBalancer
        Port: 80
        Protocol: HTTP
        DefaultActions:
          - Type: redirect
            RedirectConfig:
              Protocol: HTTPS
              Port: '443'
              Host: '#{host}'
              Path: '/#{path}'
              Query: '#{query}'
              StatusCode: HTTP_301
  ```
- [x] Teach `scripts/package-eb.mjs` to stage `.ebextensions/` beside
  `Dockerfile` and `app.jar` — **done 2026-09-12**: it copies every hidden
  directory under `deploy/eb/`, so this file needs only to exist.
- [x] **Raise nginx's request body limit** — **done 2026-09-12**:
  `deploy/eb/.platform/nginx/conf.d/client_max_body_size.conf` at `10M`
  ([event photo unit](../specs/2026-09-12-event-images-served-and-eb-upload-limit.md)).
  Proved only by the 3 MB upload in [`connecting-s3.md`](connecting-s3.md) §5.
  **Zip entries must use forward slashes** — the script writes them itself,
  because Windows PowerShell's `CreateFromDirectory` wrote
  `.platform\nginx\...`, which the instance reads as one misnamed file. After
  changing packaging, `unzip -l` the bundle.
- [ ] **Verify:** `curl -sI http://api.campusvibe-mcgill.com/actuator/health` → `301` with an `https://` location.

Until this lands, every client uses the `https://` address explicitly.

## 4. Environment properties — Arpan · console

**Updated 2026-12-29:** the initial 2026-09-12 plaintext environment-property
approach has been replaced. Infisical `prod /backend` automatically syncs to
encrypted AWS SSM Parameter Store parameters in `ca-central-1` under
`/campusvibe/prod/backend/<KEY>`; the EB instance resolves ARN references using
its role. In **Elastic Beanstalk → Configuration → Updates, monitoring, and
logging → Environment properties**, map each application variable to its SSM
Parameter Store ARN, not its value. Add new keys/mappings when needed; for
existing secrets edit Infisical, wait for sync and redeploy/refresh EB. See
[EB production runbook](../../docker/EB-DEPLOYMENT.md) and
[ADR-034](../decisions/ADR-034-local-secrets-through-native-infisical-cli.md).

**Required — the application refuses to start without these:**

| Property | Value | Notes |
|---|---|---|
| `SPRING_PROFILES_ACTIVE` | `prod` | Already set; keep |
| `SPRING_DATASOURCE_URL` | `jdbc:postgresql://<rds-endpoint>:5432/campusvibe?sslmode=require` | [`connecting-rds.md`](connecting-rds.md) §5 |
| `SPRING_DATASOURCE_USERNAME` | the RDS master user | Until the dedicated user lands |
| `SPRING_DATASOURCE_PASSWORD` | **secret** | The self-managed password from [`connecting-rds.md`](connecting-rds.md) §1 |
| `JWT_SECRET` | **secret** — `openssl rand -hex 32` | At least 32 bytes; must differ from development |
| `AWS_S3_BUCKET` | `campusvibe-prod-media` | **Set 2026-09-12.** [`connecting-s3.md`](connecting-s3.md); no default |

**Required for correct behaviour:**

| Property | Value | Notes |
|---|---|---|
| `AWS_REGION` | `ca-central-1` | Already set; keep |
| `CORS_ALLOWED_ORIGINS` | `https://www.campusvibe-mcgill.com` | Comma-separated. Add another origin only if it really serves the frontend |
| `APP_BASE_URL` | `https://www.campusvibe-mcgill.com` | Links in mail point here |
| `TURNSTILE_SECRET_KEY` | **secret**, from the Cloudflare widget | Without it sign-in by email answers 503; Google still works. Its public half is `NEXT_PUBLIC_TURNSTILE_SITE_KEY` in Vercel ([ADR-031](../decisions/ADR-031-passwordless-sign-in-google-or-emailed-code.md)) |
| `AUTH_RATE_LIMIT_TRUST_XFF` | `true` | Behind CloudFront and nginx every request arrives from a proxy address (the load balancer until 2026-11-07, ADR-017); without this the whole internet shares one login budget |

**Optional:** `OPENAI_API_KEY` (**secret**; blank runs search keyword-only
**and turns the AI planner off**, which then answers 503),
`GOOGLE_CLIENT_ID` (public),
`GOOGLE_PLACES_API_KEY` (**secret**; blank turns the place suggestions on the event
form off, [ADR-040](../decisions/ADR-040-place-suggestions-through-our-backend.md)). The planner also reads `OPENAI_CHAT_MODEL`,
`OPENAI_MAX_OUTPUT_TOKENS` and `OPENAI_CHAT_TIMEOUT`, whose defaults
(`gpt-4.1-mini`, `1200`, `60s`) need no property; see
[`docker/EB-DEPLOYMENT.md`](../../docker/EB-DEPLOYMENT.md). Its reply streams
through nginx and the load balancer: the backend sends `X-Accel-Buffering: no`
and a keep-alive every 15 seconds, so no `.platform` change is expected, but
neither has been seen behind the real proxy ([`ai-planner.md`](ai-planner.md)). Mail properties: [`connecting-ses.md`](connecting-ses.md) §8.

**One time only — the first administrator.** `AdminBootstrapRunner` grants
`ROLE_ADMIN` at startup and never revokes it:

- [ ] Sign in on the deployed site with Google first, then set
  `APP_BOOTSTRAP_ADMIN_ENABLED=true` and `APP_BOOTSTRAP_ADMIN_EMAIL=<that address>`.
  It promotes an existing account and never creates one. Platform admins can only
  sign in with Google.
- [ ] After the restart and one admin login, set `APP_BOOTSTRAP_ADMIN_ENABLED=false`
  and remove the email.

**Remove — read by no code:** `DB_HOST`, `DB_NAME`, `DB_PORT`, `DB_USERNAME`,
`FRONTEND_URL`. (`S3_BUCKET_NAME` was removed 2026-09-12.)

**Never set:** `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`; and
`AWS_S3_ENDPOINT`, `AWS_S3_ACCESS_KEY`, `AWS_S3_SECRET_KEY`, which point the S3
client away from AWS ([ADR-011](../decisions/ADR-011-minio-replaces-fakes3.md)).

**Verify the names** — query `OptionName` only; values come back in plaintext:
```bash
aws elasticbeanstalk describe-configuration-settings \
  --application-name CampusVibe --environment-name CampusVibe-Backend-Prod \
  --query 'ConfigurationSettings[0].OptionSettings[?Namespace==`aws:elasticbeanstalk:application:environment`].OptionName'
```

## 5. Build and deploy the first real version — Arpan

Depends on §1, §4 and [`connecting-rds.md`](connecting-rds.md) §1–§4.

- [ ] `node scripts/verify.mjs --all --full` green on the commit being deployed.
- [ ] `node scripts/package-eb.mjs` → `dist/eb/campusvibe-backend-<timestamp>-<sha>.zip`.
  A `-dirty` suffix means uncommitted changes went in — do not deploy it.
- [ ] **Elastic Beanstalk → Environment → Upload and deploy** → the zip, version
  label the zip's name.
- [ ] Watch **Events** until health is Green. If it goes Severe, read the
  container log (`MSYS_NO_PATHCONV=1` stops Git Bash rewriting the leading slash):
  ```bash
  MSYS_NO_PATHCONV=1 aws logs tail \
    /aws/elasticbeanstalk/CampusVibe-Backend-Prod/var/log/eb-docker/containers/eb-current-app/stdouterr.log \
    --since 15m --follow
  ```
- [ ] Expect: the `prod` profile active, Flyway applying every migration,
  `Started Main`, and `Mail: no spring.mail.host configured` until SES is wired.
- [ ] Check the database side: [`connecting-rds.md`](connecting-rds.md) §7.

## 6. Verify end to end — Check

```bash
API=https://api.campusvibe-mcgill.com
curl -s $API/actuator/health                                   # status UP
curl -s -o /dev/null -w '%{http_code}\n' $API/api/v1/clubs      # 200
curl -s -o /dev/null -w '%{http_code}\n' $API/api/v1/events     # 200
curl -s -o /dev/null -w '%{http_code}\n' $API/api/v1/users/me   # 401 without a token
curl -si -X OPTIONS $API/api/v1/clubs \
  -H 'Origin: https://www.campusvibe-mcgill.com' \
  -H 'Access-Control-Request-Method: GET' | grep -i access-control-allow-origin
```

- [ ] Sign up and log in from the deployed frontend; an authenticated page loads
- [ ] First administrator bootstrapped, then the bootstrap switched off
- [ ] A club logo uploads and displays — [`connecting-s3.md`](connecting-s3.md) §5
- [ ] An upload without a token is refused
- [ ] The container log holds no password, token, JWT or `Authorization` header (guide §19)

## 7. The frontend's side — Arpan · Vercel, not AWS

- [x] Production configuration uses the automatic Infisical Secret Sync from
  `prod /frontend` to Vercel project `campus-vibe`, Production (confirmed by
  Arpan 2026-12-29). Maintain `NEXT_PUBLIC_API_URL` and `API_INTERNAL_URL` in
  Infisical, targeting `https://api.campusvibe-mcgill.com`. The `/media/**`
  rewrite resolves `API_INTERNAL_URL` at request time (`frontend/next.config.ts`),
  so uploaded images break without it. Wait for the sync, then redeploy Vercel
  to apply changes. Remaining Vercel build-setting documentation is tracked by
  [BUG-018](../bugs/bugs.md#bug-018).

---

## Later — not needed to connect

- [ ] Deploy from CI with GitHub OIDC and an ECR image per commit — guide §21–§22; no OIDC provider or ECR repository exists yet
- [ ] Revisit secret-refresh automation or alternative destinations only with an approved ADR; current Infisical → SSM Parameter Store → EB is in place
- [ ] Revisit the instance size against measured memory

## Appendix — how this was read

```bash
aws elasticbeanstalk describe-environments
aws elasticbeanstalk describe-environment-resources --environment-name CampusVibe-Backend-Prod
aws elasticbeanstalk describe-configuration-settings --application-name CampusVibe --environment-name CampusVibe-Backend-Prod --query '…OptionName'
aws elbv2 describe-listeners --load-balancer-arn <from describe-environment-resources>
aws elbv2 describe-target-groups --load-balancer-arn <same>
aws autoscaling describe-auto-scaling-groups
aws iam list-attached-role-policies --role-name CampusVibe-ElasticBeanstalk-EC2Role
aws ec2 describe-addresses
nslookup api.campusvibe-mcgill.com
```
