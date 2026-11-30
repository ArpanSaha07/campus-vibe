# ADR-027 — Terraform describes the AWS infrastructure, adopted by import

**Status:** Accepted 2026-11-29 (Arpan)
**Date:** 2026-11-29
**Decided in:** a `/start` session, 2026-11-29 — [spec](../specs/2026-11-29-terraform-foundation.md)
**Participants:** Claude · **Approved by:** — Arpan
**Implemented in:** `infra/terraform/`, `scripts/hooks/guard-aws.mjs` on `setup/terraform-integration`, 2026-11-29, uncommitted

## Context

Every AWS resource CampusVibe runs on (the media bucket, `campusvibe-prod-db`,
its security group, three IAM roles, the Elastic Beanstalk environment, the
CloudFront distribution, the RDS stop schedule) was built by hand in the
console between 2026-09 and 2026-11. Their configuration is recorded only in
prose: [`rules/aws-handling.md`](../../.claude/rules/aws-handling.md) and the
`connecting-*.md` runbooks. Prose drifts, and it already had: on 2026-11-29 the
rule still said production was paused while the account showed it running.
Nothing detects a console change. The bucket is tagged `ManagedBy=Manual`
because nothing else tracks it.

Two constraints shape any answer. The repository is **public**, and every tool
that records infrastructure keeps a state or template that can hold secret
values. And production **already exists**, so a tool has to adopt resources in
place rather than recreate them.

## Options considered

### A. Terraform, state in S3, adopting resources with import blocks — chosen

HCL in `infra/terraform/`, the `hashicorp/aws` provider, state in a private,
versioned S3 bucket with S3-native locking (Terraform 1.10 or later, no
DynamoDB table). Existing resources come in one group at a time through
`import` blocks, each import done only when `terraform plan` shows nothing
destructive. `terraform plan` is the drift check.

Costs: a second language in the repository, and a state file that holds every
attribute in plaintext, so it must never reach Git and a plan log must never be
public while it could print a secret. Terraform also talks to AWS through its
own SDK, so the `aws` guard hook ([ADR-009](ADR-009-aws-guardrails-enforced-by-a-hook.md))
saw none of it until it was extended in this same change.

### B. CloudFormation, or the CDK on top of it

AWS-native, with no separate state to protect: the stack is the state.
Rejected for adoption cost. Importing existing resources into a stack is
resource-by-resource and stricter about what can be imported, and Elastic
Beanstalk already runs its **own** CloudFormation stack for the environment. A
second stack around the same resources invites two owners. The CDK adds a
TypeScript build step to the same engine.

### C. Keep the console and the runbooks

No new tool, no state to protect. Rejected: it is the status quo that let the
rule file contradict the account, and it cannot detect drift at all.

## Decision

Option A. Adoption is import-first, one resource group at a time, in the
order of the [adoption guide](../CampusVibe_Terraform_Adoption_Guide.md): S3,
IAM, security groups, RDS, Elastic Beanstalk, then networking if ever. The
first import, the media bucket, changed nothing but its `ManagedBy` tag.

Rules that come with it:

- **Nothing that identifies the account or a person in committed files.**
  Credentials come from `AWS_PROFILE`, the state bucket name from a gitignored
  `backend.hcl`. `.terraform.lock.hcl` is committed; state, saved plans and
  `*.tfvars` are ignored.
- **Resources Elastic Beanstalk creates are not imported**: its service
  bucket, its instance security group, its Elastic IP. Its CloudFormation stack
  owns them. A single rule on its security group, such as the manual
  CloudFront-only port 80 rule, may be managed as a standalone rule resource.
- **Applies are Arpan's.** The guard hook refuses `terraform apply`, `destroy`,
  `import` and the state-editing commands in a session; Arpan runs them with
  `!` after reading the plan.
- **The state bucket is not managed by the state it holds.** It was created by
  hand and stays `ManagedBy=Manual`.

## Consequences

- A console edit to a managed resource is now drift that the next plan
  reverts. Change the code instead.
- Elastic Beanstalk secret properties are undecided. The environment cannot be
  imported until they are, because the provider does not mark setting values
  sensitive and a plan would print them.
- Terraform in CI is not built. On a public repository it has to be designed
  around what a plan log shows, and GitHub OIDC replaces any stored key.

## Revisit when

- A plan proposes replacing a resource nobody meant to replace. Stop
  importing until the cause is understood.
- Elastic Beanstalk is replaced by another compute service, which removes the
  two-owner problem that ruled out option B.
- A teammate or CI needs to apply. Locking and the role it assumes become the
  decision then.
