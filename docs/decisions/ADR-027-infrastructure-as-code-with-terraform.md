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

---

## Amendment 2026-11-29 — Terraform does not manage the Elastic Beanstalk environment

**In place, against the frozen-record rule, by Arpan's decision**, as ADR-004's
amendments were. The text above is unchanged. This section supersedes two lines
of it: *Elastic Beanstalk* drops out of the import order in **Decision**, and
the second bullet of **Consequences** (secret properties *undecided*) is
settled below.

### What was found

The account holds one CloudFormation stack, `awseb-e-ep7prttpws-stack`, read
2026-11-29. Elastic Beanstalk created it and runs it, and nobody edits it
directly. It owns the Auto Scaling group, the launch template, the instance
security group `sg-0e9453ad8fbde508e`, the Elastic IP and the wait
conditions. CloudFormation charges nothing for it: stacks of `AWS::*` types
are free, and the account has no third-party types or hooks. The cost is the
resources inside it.

### Why two owners drift

`aws_elastic_beanstalk_environment` would not replace that stack, it would sit
on top of it. Every Terraform apply becomes an `UpdateEnvironment` call, which
Elastic Beanstalk turns into a stack update of its own. Three owners would
then write the same settings:

1. **Terraform**, from `.tf` files.
2. **Elastic Beanstalk**, which rewrites its stack on every configuration
   update and platform update, and on every deploy through
   `scripts/package-eb.mjs`, which changes the version label.
3. **The console**, where the secret properties are typed today.

Each owner would undo the others' changes. Terraform also lists, as plan
changes, defaults that Elastic Beanstalk fills in on its own, so plans would
show changes nobody made. A change Terraform made directly to a resource
inside EB's stack, such as the security group or the Auto Scaling group, would
leave the stack out of step with its template. EB's next stack update would
then revert the change, or fail and roll back.

The account has already shown this drift with **one** console edit. The port
80 rule admitting only CloudFront's prefix list `pl-38a64351` is a manual
edit to a stack-owned group. Any environment configuration update can put
`0.0.0.0/0` back, which is why `rules/aws-handling.md` says to check the group
after every update.

### Why the secret properties settle it

The environment's settings are one `setting` block set. The provider does not
mark their values sensitive, so `JWT_SECRET`, `OPENAI_API_KEY`,
`SPRING_DATASOURCE_PASSWORD` and the rest would land in plaintext in state and
in any plan log, and this repository is public. `ignore_changes` cannot spare
only the `aws:elasticbeanstalk:application:environment` namespace: it ignores
the whole `setting` set or none of it. Ignoring the whole set means Terraform
neither manages nor watches anything about the environment, which is the same
as not importing it, with secrets in state as well.

### Decision, amended

- **The environment, and everything its stack owns, stay Elastic Beanstalk's.**
  Its properties, secret or not, stay in EB and are set in the console as
  today. Nothing moves to Terraform, SSM or Secrets Manager because of this
  ADR.
- **Terraform manages what surrounds the environment**: the media bucket, the
  IAM roles and instance profile EB is given, `campusvibe-database-sg`, RDS,
  CloudFront and the RDS stop schedule.
- **At the seam, Terraform looks EB's resources up and never owns them.** A
  rule that admits EB's instance group finds it with an `aws_security_group`
  data source filtered on the `elasticbeanstalk:environment-name` tag, never a hard-coded `sg-` id, so the rule survives a rebuild of the
  environment. The CloudFront-only port 80 rule may be a standalone
  `aws_vpc_security_group_ingress_rule` on that looked-up group. Terraform then
  restores the rule if it goes missing, but a separate `0.0.0.0/0` rule that EB
  adds is not one Terraform owns, so a `check` block asserting that no such
  rule exists is what turns that drift into a plan warning.
- **The environment's non-secret settings are not in code yet**: platform
  version, single-instance mode, instance type, health check path, and the
  stale `aws:elbv2:listener:443 SSLCertificateArns`. The candidate home is
  `option_settings` in `.ebextensions/*.config` inside the deploy bundle, next
  to `deploy/eb/.platform/nginx/`, never holding a secret. That is its own
  unit of work.

### Rejected

- **Import the environment and ignore all settings.** Secrets still land in
  state, and Terraform would neither manage nor watch the environment.
- **Import the environment and move every secret to SSM Parameter Store first.**
  Cleaner in the long run, but it changes how the backend gets its
  configuration, for a gain that only arrives once the two-owner drift is also
  solved. It can be reconsidered on its own merits.
- **Write our own CloudFormation template for the environment.** It would be a
  second stack around the resources EB's own stack already owns.

### Revisit when, added

- The backend leaves Elastic Beanstalk (ECS, App Runner's successor, plain
  EC2), and with it EB's stack. The environment then has one owner, and
  Terraform can describe it whole.
- The secrets move out of EB properties for another reason. That removes half
  of the argument above; the two-owner drift is the other half.
- The port 80 rule's `check` block fires more than once. That is the drift
  this amendment predicts, and the case for putting the environment's settings
  in `.ebextensions` sooner.
