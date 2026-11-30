# Terraform in CI: fmt and validate

**Status:** shipped 2026-11-30, uncommitted; the GitHub-side checks wait for the branch's PR (approved by Arpan 2026-11-29, the four proposals accepted) · **Date:** 2026-11-29 · **Branch:** `setup/terraform-integration`

## Goal

Today nothing checks `infra/terraform/` except whoever happens to run
Terraform. A badly formatted file, a typo'd attribute or a broken reference
reaches `develop` unnoticed, and so does a lock file without a Linux hash. After
this ships, every pull request into `main` or `develop` that touches
`infra/terraform/` runs `terraform fmt -check` and `terraform validate` inside
`CI`, the one required check, and a failure blocks the merge as a failing test
does. The same two checks run in the push loop and in `scripts/verify.mjs`
before a push. None of this needs AWS credentials, so this unit adds no OIDC
provider, no IAM role and no secret.

## Out of scope

- **`terraform plan` in CI.** Moved to `todo.md` by Arpan, together with the
  IAM role it needs and his decision on where the plan output goes.
- **Any apply**, now or later (ADR-027).
- Failing on destroy/replace, and a nightly drift plan. Offered, not chosen.
  Both are recorded on the plan item in `todo.md`.
- `tflint`, `checkov` or other policy scanners.

## Decisions taken

- **A reusable `_terraform.yml`, called from `ci.yml` and counted by
  `ci-success`** — Arpan, 2026-11-29. It runs only when `infra/terraform/**`
  or the workflow itself changed. A skip is a pass, as for every other
  component.
- **No plan in this unit; plan mode goes to `todo.md`** — Arpan. The todo item
  carries the open role question.
- **Plan output, when plan arrives: a sticky PR comment plus the job log** —
  Arpan. Recorded here and on the todo item. Nothing in this unit prints a
  plan.
- **`verify.mjs` mirrors it** — Arpan. It gets a `terraform` component that runs
  `fmt -check` and `validate` when `infra/terraform/` changed, per
  `rules/ci-and-build.md` (*verify.mjs mirrors the workflows*).
- **Validate runs as `terraform init -backend=false`, then `validate`** —
  proposed by Claude. The S3 backend is never contacted, so forks and the push
  loop need nothing. The provider comes from the public registry and is checked
  against the committed `.terraform.lock.hcl`. Because
  `-lockfile=readonly` makes init fail instead of rewriting the lock file, a lock
  file missing the `linux_amd64` hash fails CI.
- **Terraform pinned to 1.17.2 through `hashicorp/setup-terraform`, pinned to a
  commit sha** — proposed by Claude. The version lives in `_terraform.yml`
  only, the same single-home rule `setup-trivy` follows.
- **`branch-checks.yml` gets the same job behind its own path filter** —
  proposed by Claude, so the fast push loop and `CI` do not disagree.
- **`verify.mjs` skips the component when `terraform` is not installed, and
  says so** — proposed by Claude. A teammate who never touches infrastructure
  should not need Terraform to push. CI still enforces it.

## Open questions

- Confirm or change the four *proposed by Claude* lines above. They are the
  defaults implementation will follow.

## Files expected to change

- `.github/workflows/_terraform.yml` (new): checkout, `setup-terraform`,
  `fmt -check -recursive`, `init -backend=false -lockfile=readonly`,
  `validate`. `permissions: contents: read`, no secrets.
- `.github/workflows/ci.yml`: an `infra` output on the `changes` job, a
  `terraform` job, and that job added to `ci-success`'s `needs` and its report.
- `.github/workflows/branch-checks.yml`: a `terraform` path filter and job.
- `scripts/verify.mjs`: the `terraform` component, `--terraform`, and its place
  in `--all` and in the changed-files selection.
- Mapped docs: `docs/architecture/ci-cd-pipeline.md` (a file-by-file entry for
  `_terraform.yml`), `docs/architecture/terraform.md` (*Running it*),
  `infra/terraform/README.md`, and `rules/ci-and-build.md` if a trap turns up.

## Verification

```bash
node scripts/verify.mjs --terraform              # fmt + validate locally
node scripts/verify.mjs --all                    # nothing else regressed
# Deliberately misformat s3.tf: verify.mjs --terraform fails; restore.
```

On GitHub, from this branch's PR:

- `CI` shows a `terraform` job that ran (the branch touches `infra/terraform/`)
  and passed.
- A follow-up commit that misformats one `.tf` file turns `CI` red, and the
  revert turns it green.
- A PR touching only `frontend/` shows the `terraform` job skipped and `CI`
  green.
- The job log shows `init -backend=false`, and the workflow holds no AWS secret
  or `id-token` permission.

## To update at wrap-up

- `ci-cd-pipeline.md`: the new reusable workflow, and the `ci-success` needs
  list.
- `terraform.md` and `infra/terraform/README.md`: CI runs fmt and validate,
  and plan does not run yet.
- `rules/ci-and-build.md`: a line if the lock file or version pin turns out to
  be a trap.
- `STATUS.md` shipped line. `tasks-completed.md` entry. Narrow the todo plan
  item if anything here settles part of it.
