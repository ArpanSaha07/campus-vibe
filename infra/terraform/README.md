# CampusVibe infrastructure (Terraform)

The AWS resources CampusVibe runs on, as code. Application builds and deploys
stay in GitHub Actions and `scripts/package-eb.mjs`; this folder describes the
infrastructure underneath. Why Terraform, and the rules that come with it:
[ADR-027](../../docs/decisions/ADR-027-infrastructure-as-code-with-terraform.md).
The order resources are adopted in:
[the adoption guide](../../docs/CampusVibe_Terraform_Adoption_Guide.md).

## What Terraform manages

| Resource | Since | How it arrived |
|---|---|---|
| `campusvibe-prod-media` and its public access block, ownership controls and encryption | 2026-11-29 | `import` blocks in `imports.tf` |

Everything else in the account is still managed by hand. **Do not change a
resource in this table in the console**: the next `terraform plan` will
show it as drift and the next apply will revert it.

Never imported: the resources Elastic Beanstalk creates for itself (its service
bucket, its instance security group, its Elastic IP), which its own
CloudFormation stack owns.

## First-time setup

Terraform 1.10 or later, and an AWS SSO profile for the CampusVibe account.

```bash
cd infra/terraform
cp backend.hcl.example backend.hcl       # fill in the state bucket name
export AWS_PROFILE=<your sso profile>     # never written into a .tf file
aws sso login
terraform init -backend-config=backend.hcl
```

State lives in S3 (`campusvibe-tfstate-<account id>`, versioned, private,
locked with an S3 lockfile), never on a laptop and never in Git.

## Making a change

```bash
terraform fmt -recursive
terraform validate
terraform plan -out=tfplan               # read ALL of it
terraform apply tfplan                   # only after the plan is understood
```

Stop if a plan shows `-/+` (replace) or `-` (destroy) on anything you did not
mean to remove. `prevent_destroy` guards the media bucket, but not every
resource will have it.

CI runs `fmt -check` and `validate` on every pull request that touches this
folder (`.github/workflows/_terraform.yml`, no AWS access), and
`node scripts/verify.mjs --terraform` runs the same before a push. CI does not
run `plan` yet, and never runs `apply`.

In a Claude Code session, `scripts/hooks/guard-aws.mjs` allows `fmt`, `init`,
`validate`, `plan`, `show` and `output` and refuses `apply`, `destroy`,
`import` and state edits. Those are run by a person, after reading the plan.

## Public repository: what is committed and what is not

| Committed | Never committed (gitignored) |
|---|---|
| `*.tf`, `.terraform.lock.hcl` | `*.tfstate*`, which holds every attribute in plaintext |
| `backend.hcl.example` | `backend.hcl`, which names the account |
| `terraform.tfvars.example` | `*.tfvars`, `*.tfplan`, `tfplan` |
| this README | `.terraform/`, `crash*.log`, `*override.tf` |

No profile name, account id, password or API key goes in a `.tf` file. A
secret a resource needs is either left out of Terraform with `ignore_changes`
or read from a secret store at runtime.
