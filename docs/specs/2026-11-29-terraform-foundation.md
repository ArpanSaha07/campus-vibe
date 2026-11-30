# Terraform foundation, and the media bucket as its first managed resource

**Status:** shipped 2026-11-29 (approved by Arpan) · **Date:** 2026-11-29 · **Branch:** `setup/terraform-integration`

## Goal

Every AWS resource CampusVibe runs on was made by hand in the console, and its
configuration survives only in `rules/aws-handling.md` and the runbooks. After this
ships, `infra/terraform/` is a working Terraform root with its state in a private,
versioned S3 bucket, and `campusvibe-prod-media` is described in code and recorded
in that state. A later `terraform plan` reports any console change to the bucket as
drift. Nothing about the bucket's behaviour changes; the only change to it is the
`ManagedBy` tag. Terraform commands that write to AWS are refused in a Claude
session the same way a writing `aws` command is. This is the guide's Phase 1 plus
the first step of its import order
([`CampusVibe_Terraform_Adoption_Guide.md`](../CampusVibe_Terraform_Adoption_Guide.md)).

## Out of scope

- Every other resource: RDS, `campusvibe-database-sg`, the IAM roles, the Elastic
  Beanstalk application and environment, the RDS stop schedule, CloudFront, ACM,
  the VPC. Each one is its own later unit, in the guide's import order.
- A dev or staging environment, and any new billable resource apart from the state
  bucket.
- Terraform in GitHub Actions (fmt/validate/plan on PRs) and GitHub OIDC. That is
  guide PR 6, and on a public repo it needs its own thinking about what a plan log
  prints.
- Elastic Beanstalk secret properties: Arpan chose *decide later*. They block only
  the Elastic Beanstalk import.
- Bucket versioning or lifecycle on `campusvibe-prod-media`, even though BUG-039's
  edge argues for versioning. Adding either would be a behaviour change, not an
  import.
- The unattached `CampusVibeProdMediaS3Access` policy. Deleting it is still
  Arpan's.

## Decisions taken

- **Scope is the skeleton plus importing `campusvibe-prod-media`** — Arpan, 2026-11-29.
  The other options were the skeleton alone, or a new dev environment (about
  $15–20 a month for its RDS).
- **State lives in an S3 backend from day one** — Arpan. A new bucket, matching the
  media bucket baseline plus versioning, with S3-native locking (`use_lockfile`,
  which needs Terraform ≥ 1.10, so no DynamoDB table). The bucket name goes in a
  gitignored `backend.hcl`; `backend.hcl.example` is committed.
- **Elastic Beanstalk secret properties: decide later** — Arpan.
- **Write a Proposed ADR-027 for adopting Terraform** — Arpan. It covers
  Terraform over CloudFormation/CDK and over console plus runbooks, import-first
  adoption, and the public-repo constraint that state and plans hold secrets in
  plaintext. Only Arpan flips its Status.
- **Extend `guard-aws.mjs` to cover `terraform`** — Arpan. `fmt`, `init`,
  `validate`, `plan`, `show`, `output`, `state list` and `state show` are free.
  `apply`, `destroy`, `import`, `state rm`, `state mv`, `force-unlock` and `taint`
  are refused unless `CAMPUSVIBE_ALLOW_AWS_WRITE=1`. Unknown subcommands fail
  closed. Arpan added *don't apply to this session yet*. This spec reads that as:
  the hook is built in this unit, after approval, and not during the `/start`
  session.
- **The first apply imports and flips the tag together** — Arpan. Done means the
  apply reports the bucket and its sub-resources imported, one in-place tag update
  (`ManagedBy` `Manual` → `Terraform`), 0 added and **0 destroyed**. Arpan runs it
  with `!`.
- **Nothing that identifies the account or a person goes in committed `.tf`
  files** — from `rules/aws-handling.md` (public repo). No profile name: use
  `AWS_PROFILE`, as the guard hook already expects. No account ID: use
  `data.aws_caller_identity`. No secrets. `.terraform.lock.hcl` **is** committed.

## Open questions

None. The three raised at `/start` were settled on 2026-11-29:

- **Production is running on purpose** — Arpan. The paused line in
  `rules/aws-handling.md` was corrected the same day, outside this unit's code.
- **The guard-hook reading above is right** — Arpan.
- **Terraform v1.17.2 is installed** (winget). It satisfies `>= 1.10` for
  `use_lockfile`. The binary is at the winget package path, and a shell started
  before the install does not have it on `PATH` until Claude Code restarts.

## Files expected to change

- `infra/terraform/`: `versions.tf` (Terraform ≥ 1.10, `hashicorp/aws ~> 6.0`),
  `providers.tf` (region variable, `default_tags` for `Project`, `Environment`,
  `ManagedBy`), `backend.tf` (an empty `s3` block, partial configuration),
  `variables.tf`, `outputs.tf`, `s3.tf` (bucket with `prevent_destroy`,
  public-access block, ownership controls, SSE-S3 with bucket keys), `imports.tf`
  (one `import` block per resource, kept as the record of what was adopted),
  `backend.hcl.example`, `terraform.tfvars.example`, `.terraform.lock.hcl`,
  `README.md`.
- `.gitignore`: `.terraform/`, `*.tfstate`, `*.tfstate.*`, `*.tfplan`,
  `*.tfvars`, `*.tfvars.json` (with `!*.example`), `backend.hcl`, `crash*.log`,
  `override.tf`, `*_override.tf`, `.terraformrc`, `terraform.rc`.
- `scripts/hooks/guard-aws.mjs`: the `terraform` allowlist.
- `docs/decisions/ADR-027-infrastructure-as-code-with-terraform.md` and
  `docs/decisions/README.md`.
- `scripts/docs-map.json`: map `infra/terraform/**` to its doc and rule.

## Verification

```bash
cd infra/terraform
terraform fmt -check -recursive
terraform init -backend-config=backend.hcl
terraform validate
terraform plan        # expect: N to import, 1 to change (tags), 0 to add, 0 to destroy
! terraform apply     # Arpan, after reading the plan
terraform plan        # expect: No changes.
```

Also:

- `aws s3api get-bucket-tagging` shows `ManagedBy=Terraform`.
- `git status --ignored` shows the state, `backend.hcl` and `.terraform/` ignored.
- A session-run `terraform apply` is refused by the hook.
- `node scripts/verify.mjs` passes.

## To update at wrap-up

- `.claude/rules/aws-handling.md`: the media bucket is `ManagedBy=Terraform`, and
  console edits to it are now drift. Add the state bucket. Add the terraform verbs
  to *Enforced, not just written*. Correct the paused/running line.
- `docs/architecture/aws-deployment.md`: record the infrastructure change, per the
  rule.
- A new `docs/architecture/terraform.md` per `implementation-docs`, listed in
  `docs/README.md`.
- ADR-027 in the index, as Proposed.
- `STATUS.md` shipped line. `todo.md`: queue the next imports (IAM, then
  security groups, then RDS, then Elastic Beanstalk) and Terraform CI.
