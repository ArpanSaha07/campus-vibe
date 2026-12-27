# ADR-028 — The backend deploys from GitHub Actions as a CI-built source bundle, not an image from a registry

**Status:** Accepted 2026-12-06 (Arpan)
**Date:** 2026-12-05
**Decided in:** [spec](../specs/2026-12-05-backend-cd-elastic-beanstalk.md)
**Participants:** Claude (session) · **Approved by:** Arpan, 2026-12-06
**Implemented in:** — added when the work lands

## Context

Every backend release so far is manual: `node scripts/package-eb.mjs` builds
the jar, stages it as `app.jar` beside `deploy/eb/Dockerfile` with the
`.platform/` directories, zips it with forward-slash entries
(`scripts/package-eb.mjs:96-170`), and Arpan uploads the zip in the Elastic
Beanstalk console. The first deploy ran 2026-09-15.

The CD prerequisites in `docs/TODO/todo.md:348-353` list a registry decision,
GHCR or ECR, as a blocker for automating it. That list was written before the
source-bundle path existed and was proved in production. Automating the deploy
forces the question: what artifact does the pipeline hand to Elastic Beanstalk?

Constraints that apply:

- The instance is a single `t3.micro` with 1 GiB, behind CloudFront
  (ADR-017). Building Maven on it was rejected for memory and deploy time
  (`deploy/eb/Dockerfile:11-16`).
- AWS access from CI is through GitHub OIDC only, never stored keys
  (`todo.md:354`, `rules/aws-handling.md`).
- No new billable resource without approval (`rules/aws-handling.md`, Spend).
- `ci.yml` runs nothing after a merge to `main`; what the PR tested is the
  merge result because both rulesets are strict (`ci.yml:41-46`).

## Options considered

### A. CI builds the jar and ships the existing source bundle — chosen

GitHub Actions runs `mvnw -B clean package`, then
`package-eb.mjs --skip-build`, uploads the zip to Elastic Beanstalk's own
service bucket and calls `create-application-version` and
`update-environment`. The instance runs `docker build` on a two-line
Dockerfile (a JRE base plus one `COPY`), which is seconds, not a Maven build.

Costs: the image is still built on the instance, so the image that runs is not
byte-identical to any image CI scanned (today CI never builds
`deploy/eb/Dockerfile` at all, `todo.md:340`). The JRE base is pulled from
Docker Hub at deploy time, so a Docker Hub outage or rate limit can fail a
deploy. The deploy role needs `PutObject` on the EB service bucket.

Why taken: it is the exact path production already runs, it needs no new
resource and no new failure mode beyond automation itself, and the manual
`package-eb.mjs` and the pipeline stay one code path.

### B. CI builds an image and pushes it to ECR; EB pulls it

A `Dockerrun.aws.json` v3 bundle names an ECR image (`docker/Dockerrun.aws.json`
is an unused v1 template today). CI builds, Trivy-scans and pushes; the
instance only pulls.

Costs: a new billable resource (ECR storage, small but nonzero, plus a
lifecycle policy to keep it small), a second IAM grant (the instance role must
pull from ECR), the registry decision `todo.md:351` asks for, and a different
deploy path from the proved manual one.

Why not taken now: its real advantage, the scanned image is the running image,
is not yet earned, since the PR gate does not build the production image
(`todo.md:340`). It is the natural next step once that lands.

### C. CI builds an image and pushes it to GHCR; EB pulls it

As B, with GitHub's registry, free for a public repository.

Costs: the instance must pull from outside AWS, so a private package needs a
registry credential stored on the instance (in `.dockerconfigjson` in an S3
object or an EB property), which is a long-lived secret this project
otherwise avoids. A public package removes that but publishes the production
image.

Why not taken: it reintroduces a stored credential, or makes the image public,
for no gain over B.

### D. Keep deploying by hand

Costs: a release is a person remembering the steps, and the `-dirty` suffix in
the bundle name (`package-eb.mjs:137-140`) is the only sign a bundle was built
from uncommitted code.

Why not taken: Arpan asked for automation; it is Phase 6 of the deployment
guide.

## Decision

On a push to `main` that touches `backend/**` (not Markdown), `deploy/eb/**`,
`scripts/package-eb.mjs` or the deploy workflow itself, a GitHub Actions job
builds the jar with `mvnw -B clean package`, packages it with
`package-eb.mjs --skip-build`, uploads the zip to the existing Elastic
Beanstalk service bucket `elasticbeanstalk-ca-central-1-<account>`, and
deploys it to `CampusVibe-Backend-Prod` as an Application Version labelled
with the commit sha, authenticating through a GitHub OIDC role Arpan creates
in the console. No registry is introduced.

## Consequences

- Easy: the manual and automated paths are the same script, so a bundle that
  works by hand works in CI. Rollback is redeploying an older Application
  Version from the console.
- Easy: no new resource and no new monthly cost.
- Hard: what runs is built on the instance from a base pulled at deploy time,
  so a scanned image is not guaranteed to be the running image.
- The deploy role writes into a bucket Elastic Beanstalk owns. The
  session-level rule *never write to it* (`rules/aws-handling.md`) still binds
  sessions; the role is scoped to one key prefix.
- `todo.md:351`'s registry prerequisite is no longer a blocker for the backend.

## Revisit when

- The PR gate builds and scans `deploy/eb/Dockerfile` (`todo.md:340`): then B
  makes the scanned image the running image, and is worth its cost.
- A deploy fails because Docker Hub refused or rate-limited the base pull.
- A second instance or environment arrives, so building per instance repeats
  work.
- The backend leaves Elastic Beanstalk (`todo.md:325`).
