# Terraform — the AWS infrastructure as code

**Date:** 2026-11-29 · **Branch:** `setup/terraform-integration`
**Code as of:** `f96e97c` — scheduled refresh 2026-12-28, re-stamped: `git diff e81df9e..f96e97c` over this doc's mapped paths is empty, because that range is the backend deploy workflow (PR #95), the Tomcat and Trivy fix (PR #98), Spring Boot 4 and Jackson 3 (PR #100) and docs, none of which touch what this doc describes. Before that, `e81df9e` — scheduled refresh 2026-12-03, re-stamped without a content change: `git diff ef35366..e81df9e` over this doc's mapped paths is empty, because that range touched only `.github/workflows/delete-staleness-branch.yml`, `.claude/CLAUDE.md` and docs. Before that, `ef35366` (PR #92 on `main`) — re-read 2026-11-30 against the committed checks `5f8a937`: `_terraform.yml` (version 1.17.2, `fmt -check`, `init -backend=false -lockfile=readonly`, `validate`), its `ci.yml` and `branch-checks.yml` callers and `verify.mjs --terraform` match *In CI*, and the `infra/terraform/README.md` change only drops the deleted adoption guide's link and adds the CI paragraph. Before that, `7ec2397` plus the then-uncommitted checks in CI ([spec](../specs/2026-11-29-terraform-ci-fmt-validate.md)), re-read 2026-11-30 for *The guard* and *In CI*
**Authors:** Claude (Opus 5.5), with Arpan reviewing the plan and approving the apply
**State:** ✅ **Live for one resource group.** `campusvibe-prod-media` is imported; a re-plan after the apply reported *No changes*.
**Decision:** [ADR-027](../decisions/ADR-027-infrastructure-as-code-with-terraform.md) (Accepted) · **Spec:** [2026-11-29-terraform-foundation](../specs/2026-11-29-terraform-foundation.md)

## What it does

`infra/terraform/` is one Terraform root describing production in
`ca-central-1`. Today it manages four resources, the media bucket and its three
configuration resources, adopted from the console by `import` blocks
(`imports.tf`). Everything else in the account is still hand-managed and
recorded in [`rules/aws-handling.md`](../../.claude/rules/aws-handling.md).

| File | Holds |
|---|---|
| `versions.tf` | Terraform `>= 1.10.0`, `hashicorp/aws ~> 6.0` (6.74.0 locked) |
| `providers.tf` | Region from a variable; `default_tags` `Project`, `Environment`, `ManagedBy=Terraform`. No profile, no account id |
| `backend.tf` | S3 backend, partial: key, region, `encrypt`, `use_lockfile`. The bucket name comes from the gitignored `backend.hcl` |
| `s3.tf` | The media bucket (`prevent_destroy`), public access block, ownership controls, SSE-S3 with bucket keys |
| `imports.tf` | The adoption record. Import blocks are no-ops once a resource is in state, and are kept as history |
| `.terraform.lock.hcl` | Provider checksums for `windows_amd64`, `linux_amd64`, `darwin_arm64`, `darwin_amd64`, so a teammate or CI does not rewrite it |

## Why it is shaped this way

**Import, not recreate.** Production existed before Terraform. Writing
equivalent resources and applying would have tried to create a second bucket
under the same name. Import blocks (Terraform 1.5 and later) put the adoption
in the plan, where it can be reviewed, rather than in an untracked
`terraform import` command. The first apply read *4 imported, 0 added, 1
changed, 0 destroyed*, and the one change was the `ManagedBy` tag.

**The tag moved through `default_tags`, so the plan shows it twice.** `tags`
loses `ManagedBy` because the resource no longer sets it, and `tags_all`, the
effective set AWS receives, goes from `Manual` to `Terraform`. `Project` and
`Environment` already matched the defaults and did not move.

**What is deliberately not modelled on the bucket.** No CORS (ADR-010: no
browser calls the bucket), no bucket policy, no versioning, no lifecycle. Each
absence is written in `s3.tf` so nobody adds one as a tidy-up. Turning on
versioning is a behaviour change with BUG-039 attached, not part of an import.
The live encryption rule also carries `blocked_encryption_types = [SSE-C]`.
Provider 6.74 reads it and showed no diff, so the configuration does not
repeat it.

**State in S3, and the state bucket outside the state.**
`campusvibe-tfstate-<account>` was created by hand under the S3 carve-out:
versioned, all four public access blocks, SSE-S3, `ManagedBy=Manual`. A state
that managed its own bucket could plan to delete the place it is stored.
Locking uses S3's native lockfile (`use_lockfile`, Terraform 1.10 and later), so
there is no DynamoDB table. Versioning has already paid off once: the lock
objects' versions showed that a failed apply never reached the backend.

**Public repository.** State and saved plans hold every attribute in
plaintext, so `*.tfstate*`, `*.tfplan`, `tfplan`, `*.tfvars` and `backend.hcl`
are gitignored. The account id appears in no committed file:
`backend.hcl.example` carries zeros, and the docs write `<account>`.

**Elastic Beanstalk stays out.** The environment is run by EB's own
CloudFormation stack (`awseb-e-…-stack`, holding the Auto Scaling group, the
launch template, the instance security group and the Elastic IP), which costs
nothing itself. Terraform's EB resource keeps all settings in one block, so its
secret properties would reach the state and the plan with no way to ignore
only them. And a Terraform-managed environment would be a second owner on top
of EB's stack: every apply becomes an EB stack update, while EB, deploys and
the console keep rewriting the same settings. So the environment and its
properties stay in EB, and Terraform manages what surrounds it
([ADR-027, amendment 2026-11-29](../decisions/ADR-027-infrastructure-as-code-with-terraform.md#amendment-2026-11-29--terraform-does-not-manage-the-elastic-beanstalk-environment)).
Anything Terraform points at EB's security group looks it up by EB's
environment tag, never by a hard-coded id, so it survives a rebuild.

## Running it

See [`infra/terraform/README.md`](../../infra/terraform/README.md). Two
machine-specific traps, both held in `rules/aws-handling.md`:

- Run Terraform as `AWS_PROFILE=AdministratorAccess-<account>`, not
  `campusvibe-admin`: a dead static key under that name in
  `~/.aws/credentials` wins inside Terraform's SDK and fails
  `InvalidClientTokenId`, while the CLI still works.
- Terraform installed by winget is on `PATH` only for processes started after
  the install.

## The guard

`scripts/hooks/guard-aws.mjs` judges `terraform` command lines as well as `aws`
ones: reads free, applies and state edits refused, and `state pull`,
`show -json` and `output -json`/`-raw` refused because they print sensitive
values unmasked. 21 cases in `guard-aws.test.mjs`. It watches Bash only, and
the PowerShell gap is queued in `todo.md`. It splits a command line on `|`, `;`
and `$(` without regard to quotes, so `bash -c '…; terraform apply'` is caught;
the price is that a quoted grep pattern containing `|terraform …` is refused
too. A quote-aware split was tried on 2026-11-29 and reverted for exactly the
hole it opened. The first apply ran from a session
through a one-line exception for `terraform apply tfplan`, which Arpan approved
explicitly and which was removed straight after. The test suite was re-run
green.

## In CI

Since 2026-11-29 ([spec](../specs/2026-11-29-terraform-ci-fmt-validate.md)),
`.github/workflows/_terraform.yml` runs `fmt -check`, `init -backend=false
-lockfile=readonly` and `validate` on Terraform 1.17.2, from `ci.yml` (inside
the required `CI` check, only when `infra/terraform/**` changed) and from
`branch-checks.yml`. It holds no secret and no AWS access, so it runs on a
fork's PR. `node scripts/verify.mjs --terraform` runs the same three commands
locally. What CI does not do, and why, is in
[`ci-cd-pipeline.md`](ci-cd-pipeline.md).

**`plan` is not in CI yet.** It needs a GitHub OIDC role and a rule for what a
public plan log may print; the options are queued in `todo.md`. Applies stay
Arpan's and never run in CI (ADR-027).

## What is next

In the import order ADR-027 sets, one group per unit: IAM roles and the instance profile,
then `campusvibe-database-sg`, then RDS (`prevent_destroy`, `ignore_changes` on
the self-managed password), then CloudFront with a `us-east-1` provider alias.
`plan` in CI comes when Arpan picks its role, designed around what a public plan
log may show, with GitHub OIDC instead of a stored key.
