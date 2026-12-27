# Backend continuous deployment to Elastic Beanstalk

**Status:** shipped 2026-12-05, unproved on GitHub · **Date:** 2026-12-05 · approved by Arpan 2026-12-05

## Goal

A push to `main` that changes anything the production backend is built from
builds the jar with Maven in GitHub Actions, packages it with
`scripts/package-eb.mjs --skip-build`, and deploys it to `CampusVibe-Backend-Prod`
through GitHub OIDC, with no AWS key stored in GitHub. A push that touches only
the frontend, docs or tooling deploys nothing. Today every backend release is
a manual `package-eb.mjs` bundle uploaded in the console
(`docs/TODO/todo.md:348`, Phase 6 of the deployment guide).

## Out of scope

- The frontend: Vercel deploys it, BUG-018 and `todo.md:341` own that.
- A container registry: the deploy ships a source bundle (Dockerfile plus
  `app.jar`), as the manual deploy has since 2026-09-15, so GHCR versus ECR
  (`todo.md:351`) is not decided here, only made unnecessary for this path.
- Building or Trivy-scanning `deploy/eb/Dockerfile` in the PR gate
  (`todo.md:340`), a separate unit.
- Putting environment settings in `.ebextensions` (`todo.md:326`).
- Terraform for the OIDC role: Arpan chose the console (below).
- Automatic rollback. A failed deploy leaves EB on its previous version, which
  EB does by itself; rolling back is redeploying an older Application Version.

## Decisions taken

- Trigger: `push` to `main`, plus `workflow_dispatch` for a manual redeploy.
  A new workflow, `deploy-backend.yml`, whose check is never named `CI`
  (`ci.yml:20-37`, `branch-checks.yml:7-16`). Arpan, 2026-12-05.
- Path filter, at the workflow level, which is safe here because nothing
  requires this check (the reason `ci.yml` avoids workflow `paths:` does not
  apply). Proposed by the session, for Arpan to confirm at approval:
  - `backend/**`: the code, `pom.xml`, `mvnw`, resources and Flyway
    migrations, everything in the jar.
  - `deploy/eb/**`: the production `Dockerfile` and `.platform/` nginx
    overrides; a change there changes what runs with no backend change.
  - `scripts/package-eb.mjs`: it decides the bundle shape, including the
    forward-slash zip entries `rules/ci-and-build.md` warns about.
  - `.github/workflows/deploy-backend.yml`: the pipeline itself.
  - Excluded: `backend/HELP.md` and any `backend/**/*.md`; `frontend/`,
    `docs/`, `.claude/`, `contracts/` (read only by tests, never packaged),
    `docker/` (local Compose only), `infra/terraform/` (applied by Arpan),
    the other workflows and scripts.
- Tests: `mvnw -B clean package`, so unit tests run and ITs do not; never
  `-DskipTests` (BUG-002). The PR already ran the full suite on this exact
  merge result (`ci.yml:41-46`). Arpan, 2026-12-05.
- No approval gate: a GitHub Environment `Production` with no required
  reviewer, used to scope the OIDC trust. Arpan, 2026-12-05.
- Before uploading, the job reads the environment status and fails red with
  a message naming `pausing-production.md` unless it is `Ready`; a paused
  production is never deployed to. Arpan, 2026-12-05.
- The OIDC provider and deploy role are created by Arpan in the console from a
  runbook the session writes; the role ARN reaches the workflow as a
  repository variable, `AWS_DEPLOY_ROLE_ARN` (an ARN is not a secret). Arpan,
  2026-12-05.
- One deploy at a time: `concurrency: deploy-backend-prod`, never cancelled
  mid-deploy.
- Application Version label carries the commit sha, as the bundle name
  already does (`package-eb.mjs:133-142`).
- AWS auth through `aws-actions/configure-aws-credentials` with
  `role-to-assume`, actions pinned to commit shas (`rules/ci-and-build.md`).

- [ADR-028](../decisions/ADR-028-backend-deploys-as-a-ci-built-source-bundle.md),
  Accepted 2026-12-06: a CI-built source bundle, no registry. Written at Arpan's
  request, 2026-12-05.
- The bundle is uploaded to Elastic Beanstalk's existing service bucket,
  `elasticbeanstalk-ca-central-1-<account>`, under one key prefix the deploy
  role alone may write. Arpan, 2026-12-05.

- The deploy role gets a narrow inline policy written in the runbook, scoped
  to `CampusVibe-Backend-Prod`, its CloudFormation stack and one prefix of the
  service bucket, not `AdministratorAccess-AWSElasticBeanstalk`; a missing
  permission found on the first run is added to the runbook. Arpan,
  2026-12-05.

## Open questions

None.

## Files expected to change

- `.github/workflows/deploy-backend.yml` (new)
- `scripts/package-eb.mjs`: only if CI needs a flag (for example a fixed
  output path, or a label without the `-dirty` suffix); otherwise untouched.
- `docs/architecture/ci-cd-pipeline.md` and `docs/architecture/aws-deployment.md`
  (mapped in `scripts/docs-map.json`), plus `connecting-elastic-beanstalk.md`
  for the first-automated-deploy section.
- A runbook section for the OIDC provider, trust policy and deploy role,
  in `connecting-elastic-beanstalk.md` or a new `connecting-github-oidc.md`.
- `.claude/rules/ci-and-build.md`, `.claude/rules/aws-handling.md`: one line
  each, what the pipeline deploys and what it may write.
- `scripts/docs-map.json` if a new doc is added.

## Verification

- `node scripts/verify.mjs`: still green (no workflow it mirrors changes).
- `actionlint .github/workflows/deploy-backend.yml` if available, otherwise a
  YAML parse.
- Locally, the exact build steps the job runs: `cd backend && ./mvnw -B clean
  package`, then `node scripts/package-eb.mjs --skip-build`, then `unzip -l`
  on the zip (forward slashes, `.platform/` present).
- After Arpan creates the role: a `workflow_dispatch` run on `main` reaches
  `Ready` and Green; `curl https://api.campusvibe-mcgill.com/actuator/health`
  answers 200; the EB Application Version label matches the commit sha.
- A push to `main` touching only `docs/` starts no run.

## To update at wrap-up

- `STATUS.md` shipped line; `todo.md:348-353` CD prerequisites and Phase 6 of
  `todo.md:360` into `tasks-completed.md`.
- `ci-cd-pipeline.md` (new workflow, why it may use workflow `paths:`),
  `aws-deployment.md` (deploys are automated), deployment guide Phase 6
  boxes.
- `rules/ci-and-build.md` and `rules/aws-handling.md` lines as above.
- ADR-028's `Implemented in:` link once it lands; this spec to
  `Status: shipped`.
