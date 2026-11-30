# CampusVibe Terraform Adoption Guide

## Purpose

This document is intended to guide a coding agent through adding Terraform to the CampusVibe project safely and incrementally.

The goal is **not** to replace the existing GitHub Actions CI/CD setup. Terraform should complement it by managing AWS infrastructure as code.

A useful mental model is:

- **GitHub Actions** = build, test, and deploy application code.
- **Terraform** = define, provision, and change the AWS infrastructure the application runs on.

CampusVibe currently uses a stack broadly consisting of:

```text
CampusVibe
├── Frontend
│   └── Next.js / TypeScript / Tailwind
│       └── Vercel
│
└── Backend
    └── Spring Boot
        └── AWS
            ├── Elastic Beanstalk
            ├── RDS PostgreSQL
            ├── S3
            ├── IAM
            ├── Security Groups
            └── related networking/configuration
```

Terraform should gradually move the AWS infrastructure from manually configured resources toward a reproducible, version-controlled setup.

---

# Why Add Terraform?

Terraform makes infrastructure configuration explicit and repeatable.

Without Terraform, important infrastructure knowledge can remain scattered across the AWS Console:

- which RDS instance type is used
- which security groups allow PostgreSQL traffic
- which IAM roles are attached to Elastic Beanstalk
- S3 bucket configuration
- CORS rules
- VPC/subnet settings
- environment-specific configuration
- storage sizing
- networking relationships
- deployment environment settings

With Terraform, that configuration is represented in code and reviewed in Git.

Instead of remembering:

```text
RDS
- PostgreSQL
- port 5432
- private access
- particular subnet group
- particular security group

S3
- private bucket
- public access blocked
- CORS configuration

Elastic Beanstalk
- Java runtime
- EC2 role
- environment configuration
- networking
```

the repository becomes the source of truth.

For example:

```text
infra/
└── terraform/
    ├── providers.tf
    ├── variables.tf
    ├── outputs.tf
    ├── s3.tf
    ├── rds.tf
    ├── security-groups.tf
    ├── iam.tf
    └── elastic-beanstalk.tf
```

---

# Desired Benefits

Terraform should eventually give CampusVibe:

1. **Reproducible infrastructure**
   - Dev/staging infrastructure can be recreated from code.
   - New environments do not require manually remembering AWS Console settings.

2. **Version-controlled infrastructure**
   - Infrastructure changes go through Git.
   - Changes can be code reviewed like application changes.

3. **Safer infrastructure changes**
   - `terraform plan` shows expected changes before they are applied.
   - Infrastructure changes can be reviewed before merge.

4. **Environment consistency**
   - Development, staging, and production environments can share reusable modules while keeping environment-specific values separate.

5. **Disaster recovery / rebuildability**
   - Infrastructure definitions provide a documented way to recreate much of the platform if an environment needs to be rebuilt.

6. **Better DevOps experience**
   - CampusVibe can demonstrate Infrastructure-as-Code alongside GitHub Actions, Docker, AWS, testing, and deployment automation.

---

# Important Constraint: Do Not Rebuild Production Immediately

CampusVibe already has working AWS resources.

Terraform initially knows nothing about those resources.

Existing infrastructure may include:

- RDS PostgreSQL
- S3 buckets
- Elastic Beanstalk environments
- IAM roles/policies
- security groups
- networking resources

Do **not** simply write equivalent Terraform resources and immediately run:

```bash
terraform apply
```

against production.

Terraform may attempt to create duplicate resources or propose destructive changes.

The safe adoption strategy is:

```text
Learn Terraform
      ↓
Create/manage low-risk or development resources
      ↓
Validate the Terraform structure
      ↓
Introduce remote state
      ↓
Integrate Terraform checks into CI
      ↓
Import selected existing resources
      ↓
Gradually bring production under management
```

---

# Recommended Adoption Strategy

## Phase 0 — Inspect the Existing Infrastructure

Before writing production Terraform, document the current AWS setup.

The coding agent should identify:

- AWS region(s)
- existing S3 buckets
- existing RDS instance
- engine/version
- DB subnet groups
- VPC and subnet configuration
- Elastic Beanstalk application/environment
- Elastic Beanstalk platform/runtime
- EB instance profile / service role
- security groups
- IAM roles/policies
- relevant environment variables
- Secrets Manager usage
- any SES/EventBridge/Lambda resources related to CampusVibe
- current GitHub Actions deployment workflow

Do not assume names or relationships.

The project principle should be:

> Never assume infrastructure configuration when it can be inspected.

The first Terraform PR should not make production infrastructure changes.

---

# Phase 1 — Add Terraform Skeleton

Create:

```text
infra/
└── terraform/
    ├── providers.tf
    ├── variables.tf
    ├── outputs.tf
    └── README.md
```

Suggested initial provider configuration:

```hcl
terraform {
  required_version = ">= 1.6.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }
}

provider "aws" {
  region = var.aws_region
}
```

Example variable:

```hcl
variable "aws_region" {
  description = "AWS region used by CampusVibe"
  type        = string
  default     = "ca-central-1"
}
```

Before using the default, verify that the existing CampusVibe infrastructure is actually in that region.

Run:

```bash
terraform fmt
terraform init
terraform validate
```

At this stage, do not create production resources.

---

# Phase 2 — Start With a Low-Risk Resource

The safest first real Terraform-managed resource is usually something isolated and easy to recreate.

For CampusVibe, S3 is a good learning target.

Possible first managed resource:

```hcl
resource "aws_s3_bucket" "campusvibe_media_dev" {
  bucket = "campusvibe-media-dev"

  tags = {
    Project     = "CampusVibe"
    Environment = "dev"
  }
}
```

Add public access protection:

```hcl
resource "aws_s3_bucket_public_access_block" "campusvibe_media_dev" {
  bucket = aws_s3_bucket.campusvibe_media_dev.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}
```

If CORS is needed:

```hcl
resource "aws_s3_bucket_cors_configuration" "campusvibe_media_dev" {
  bucket = aws_s3_bucket.campusvibe_media_dev.id

  cors_rule {
    allowed_methods = ["GET", "PUT"]
    allowed_origins = ["http://localhost:3000"]
    allowed_headers = ["*"]
  }
}
```

Do not copy production CORS origins blindly. Verify the actual frontend domains and required methods.

---

# Phase 3 — Model RDS and Security Groups in Development

The next useful learning milestone is:

```text
Backend Security Group
        │
        │ TCP 5432
        ▼
RDS Security Group
        │
        ▼
PostgreSQL
```

This is valuable because Terraform makes infrastructure relationships explicit.

Example structure:

```text
infra/terraform/
├── rds.tf
└── security-groups.tf
```

A development RDS resource may resemble:

```hcl
resource "aws_db_instance" "campusvibe_dev" {
  identifier = "campusvibe-dev"

  engine            = "postgres"
  instance_class    = "db.t4g.micro"
  allocated_storage = 20

  db_name  = "campusvibe"
  username = var.db_username
  password = var.db_password

  publicly_accessible = false

  skip_final_snapshot = true
}
```

This is only illustrative.

Before implementation, verify:

- supported PostgreSQL engine/version
- instance size
- storage type
- backup requirements
- subnet group
- deletion protection
- final snapshot policy
- encryption
- availability requirements
- production vs development configuration

Production RDS should not blindly inherit development settings such as:

```hcl
skip_final_snapshot = true
```

---

# Secrets Must Not Be Hard-Coded

Never commit values like:

```hcl
password = "my-password"
```

Use sensitive variables at minimum:

```hcl
variable "db_password" {
  type      = string
  sensitive = true
}
```

Long term, prefer integration with AWS Secrets Manager or another secret-management approach already used by CampusVibe.

Also ensure sensitive `.tfvars` files are ignored.

Example `.gitignore` additions:

```gitignore
*.tfstate
*.tfstate.*
.terraform/
*.tfvars
*.tfvars.json
crash.log
```

Do not blindly ignore every `.tfvars` file if the repository later uses non-secret checked-in example/environment files. A common pattern is:

```text
terraform.tfvars.example
```

with fake/sample values.

---

# Phase 4 — Add IAM

Once S3/RDS/networking basics are understood, bring IAM under Terraform.

Potential CampusVibe IAM responsibilities include:

- Elastic Beanstalk service role
- EC2 instance profile
- access to S3
- access to Secrets Manager
- access to other AWS services used by the backend

Use least privilege.

Avoid broad policies such as:

```json
"Action": "*",
"Resource": "*"
```

unless there is a documented and temporary reason.

The coding agent should inspect current permissions before replacing or importing anything.

---

# Phase 5 — Add Elastic Beanstalk

Terraform can manage:

- Elastic Beanstalk application
- environment
- instance profile
- service role
- networking configuration
- environment properties
- security groups
- autoscaling-related settings
- health reporting settings

Example application:

```hcl
resource "aws_elastic_beanstalk_application" "campusvibe" {
  name        = "campusvibe"
  description = "CampusVibe Spring Boot backend"
}
```

Do not hard-code an old Elastic Beanstalk solution stack from an example.

Before defining the environment, inspect and use the currently supported AWS platform for the Spring Boot/Java runtime.

The existing production environment should initially remain untouched.

A safer first step is to create a development or staging EB environment managed by Terraform.

---

# Phase 6 — Introduce Outputs

Useful Terraform outputs may include:

```hcl
output "database_endpoint" {
  value = aws_db_instance.campusvibe_dev.endpoint
}

output "media_bucket_name" {
  value = aws_s3_bucket.campusvibe_media_dev.bucket
}
```

Outputs can make infrastructure information easier to consume from deployment workflows.

Mark secret/sensitive outputs appropriately.

---

# Terraform State

Terraform state is critical.

Terraform uses state to understand that:

```text
Terraform resource
        ↕
Actual AWS resource
```

are the same thing.

Local development initially creates files such as:

```text
terraform.tfstate
terraform.tfstate.backup
```

These should not be committed to Git.

For serious use, move state to a remote backend before CI/CD or multiple people/agents can modify infrastructure.

Desired model:

```text
Developer / GitHub Actions
          │
          ▼
      Terraform
          │
          ▼
   Remote state backend
          │
          ▼
         AWS
```

For an AWS-based setup, an S3 backend is a natural option.

State locking must also be considered based on the Terraform/backend version and the selected backend strategy.

Do not let multiple automation jobs run `terraform apply` concurrently.

---

# Importing Existing Infrastructure

Because CampusVibe already has AWS infrastructure, production adoption will eventually require imports.

Conceptually:

```bash
terraform import \
  aws_s3_bucket.campusvibe_media \
  EXISTING_BUCKET_NAME
```

However, import alone is not enough.

After importing:

1. run `terraform plan`
2. compare Terraform configuration with the real resource
3. reconcile all differences
4. make sure the plan does not contain unexpected replacements or deletions
5. only then consider Terraform authoritative for that resource

Prefer modern import blocks where appropriate if the project adopts that workflow.

Example concept:

```hcl
import {
  to = aws_s3_bucket.campusvibe_media
  id = "existing-campusvibe-bucket"
}
```

Do not mass-import the entire AWS environment in one PR.

Recommended order:

```text
S3
 ↓
IAM resources with clearly understood ownership
 ↓
Security groups
 ↓
RDS
 ↓
Elastic Beanstalk
 ↓
Networking, if appropriate
```

Networking should be approached carefully because replacing a VPC/subnet/security-group relationship can be highly disruptive.

---

# Very Important: Avoid Accidental Destruction

For important production resources, consider lifecycle safeguards.

Example:

```hcl
lifecycle {
  prevent_destroy = true
}
```

This can be useful for resources such as production databases.

Also enable AWS-level safeguards where appropriate:

- RDS deletion protection
- backups
- final snapshots
- S3 versioning
- retention policies

Terraform should not be treated as a reason to remove platform-level protections.

Always read the full output of:

```bash
terraform plan
```

Pay special attention to:

```text
-/+  destroy and recreate
-    destroy
```

Unexpected replacement of an RDS instance, security group, or Elastic Beanstalk environment should block deployment until understood.

---

# GitHub Actions Integration

Terraform should complement the existing GitHub Actions workflows.

Target architecture:

```text
                    GitHub
                       │
              Pull Request / Merge
                       │
          ┌────────────┴────────────┐
          │                         │
          ▼                         ▼
 Application CI              Infrastructure CI
 GitHub Actions              GitHub Actions
          │                         │
          │                    terraform fmt
          │                    terraform validate
          │                    terraform plan
          │                         │
          ▼                         ▼
 Maven / JUnit                  Terraform
 Next.js tests                      │
 Docker                             │
          │                         ▼
          │                        AWS
          │                ┌────────┼────────┐
          │                │        │        │
          │               RDS      S3      IAM
          │                │
          └────────────────┴──────► Elastic
                                   Beanstalk
```

Recommended CI behavior:

## Pull Requests

Run:

```bash
terraform fmt -check
terraform init
terraform validate
terraform plan
```

The plan should be reviewed before merge.

## Production Apply

Do **not** automatically apply arbitrary production infrastructure changes on every push until the workflow is mature.

Prefer:

```text
PR
 ↓
terraform plan
 ↓
human review
 ↓
merge
 ↓
protected/manual production apply
```

Use GitHub Environments or equivalent approval protection for production infrastructure changes.

---

# AWS Authentication From GitHub Actions

Avoid long-lived AWS access keys when possible.

Prefer GitHub Actions OIDC with AWS IAM so workflows assume an AWS role temporarily.

Desired model:

```text
GitHub Actions
      │
      │ OIDC
      ▼
AWS IAM Role
      │
      ▼
Terraform
      │
      ▼
AWS Infrastructure
```

The Terraform role should follow least privilege.

A production Terraform role can be powerful, so protect the workflow and branch carefully.

---

# Suggested Repository Structure

Start simple.

Initial:

```text
infra/
└── terraform/
    ├── providers.tf
    ├── variables.tf
    ├── outputs.tf
    ├── s3.tf
    ├── rds.tf
    ├── security-groups.tf
    ├── iam.tf
    └── elastic-beanstalk.tf
```

Do not create modules prematurely.

Once repetition appears, evolve toward:

```text
infra/
└── terraform/
    ├── modules/
    │   ├── storage/
    │   ├── database/
    │   ├── networking/
    │   └── backend/
    │
    └── environments/
        ├── dev/
        ├── staging/
        └── prod/
```

Modules should emerge from actual repeated infrastructure, not from trying to make the first version maximally abstract.

---

# Environment Strategy

A useful long-term setup could be:

```text
dev
├── smaller RDS
├── development S3
└── development backend

staging
├── production-like RDS settings
├── staging S3
└── staging EB environment

prod
├── protected RDS
├── production S3
└── production EB environment
```

Do not duplicate all `.tf` files separately if modules can cleanly express the differences.

Environment differences should generally be represented using variables/module inputs.

---

# Example Infrastructure Change Workflow

Suppose RDS storage needs to increase from 20 GB to 30 GB.

Instead of manually changing AWS Console settings:

```diff
resource "aws_db_instance" "campusvibe_prod" {
-  allocated_storage = 20
+  allocated_storage = 30
}
```

Workflow:

```text
infra/increase-rds-storage branch
              ↓
             PR
              ↓
     terraform fmt/validate
              ↓
        terraform plan
              ↓
         Review plan
              ↓
            Merge
              ↓
     Approved terraform apply
              ↓
             AWS
```

This is the desired Infrastructure-as-Code development model.

---

# What Terraform Should NOT Do

Terraform should not replace GitHub Actions.

Continue to use GitHub Actions for application CI/CD such as:

```text
Backend
├── compile
├── Maven
├── JUnit
├── Docker build
└── deployment

Frontend
├── install
├── lint
├── tests
├── Next.js build
└── Vercel deployment
```

Terraform handles infrastructure.

Keep the responsibilities separate:

```text
Application code changed?
→ GitHub Actions application workflow

AWS infrastructure changed?
→ Terraform workflow
```

Some workflows may eventually interact, but infrastructure provisioning and application deployment should remain conceptually distinct.

---

# Drift Detection

One challenge after Terraform adoption is configuration drift.

Example:

```text
Terraform says:
RDS storage = 20 GB

Someone changes AWS Console:
RDS storage = 30 GB
```

A future:

```bash
terraform plan
```

will detect that difference.

Once a resource is Terraform-managed, avoid casually changing it manually in the AWS Console.

If an emergency/manual change is made:

1. document the change
2. update Terraform configuration
3. run `terraform plan`
4. reconcile Terraform state/configuration with reality

Terraform should become the source of truth.

---

# Areas Requiring Extra Caution

## RDS

Be especially careful with:

- replacements
- deletion protection
- backups
- final snapshots
- storage changes
- engine upgrades
- subnet changes
- credentials
- DB parameter groups

Never run an unexplained destructive plan against the production database.

## S3

Be careful with:

- object deletion
- bucket replacement
- public access configuration
- bucket policies
- CORS
- versioning
- lifecycle rules

## IAM

Be careful with:

- overly broad permissions
- removing permissions required by EB/EC2
- changing trust policies
- production Terraform role permissions

## Elastic Beanstalk

Be careful with:

- platform upgrades
- environment replacement
- instance profiles
- networking
- environment variables
- deployment behavior
- load balancer configuration

## VPC / Networking

Do this later.

Networking changes can force replacements and create outages.

Do not begin Terraform adoption by recreating the production VPC.

---

# Suggested First Milestone

The first meaningful milestone should be a Terraform-managed **development environment**, not production.

Target:

```text
Terraform
├── S3 development bucket
├── backend security group
├── RDS security group
└── development PostgreSQL instance
```

Success criteria:

- `terraform fmt -check` passes
- `terraform validate` passes
- `terraform plan` is understandable
- `terraform apply` creates only expected development infrastructure
- the Spring Boot backend can connect to the Terraform-created development RDS instance
- the app can use the development S3 bucket if required
- `terraform plan` returns no unexpected changes after the infrastructure is stable

---

# Second Milestone

Add:

```text
Terraform
├── IAM roles/policies
├── Elastic Beanstalk application
└── development/staging EB environment
```

Then verify:

```text
GitHub
   ↓
GitHub Actions
   ↓
build/test backend
   ↓
deploy application
   ↓
Terraform-managed EB infrastructure
```

Terraform should provision the environment.

GitHub Actions should continue deploying application versions.

---

# Third Milestone

Add infrastructure CI:

```text
Pull Request
    ↓
terraform fmt -check
terraform validate
terraform plan
    ↓
Review
    ↓
Protected merge/apply
```

At this point, move Terraform state to a remote backend before enabling shared or automated applies.

---

# Fourth Milestone

Begin importing existing production infrastructure.

Do this one resource group at a time.

For every imported resource:

1. inspect the live AWS configuration
2. write matching Terraform configuration
3. import the resource
4. run `terraform plan`
5. reconcile differences
6. ensure there are no unexpected destructive actions
7. merge only when the plan is safe
8. stop managing that resource manually through AWS Console

---

# Coding-Agent Implementation Rules

The coding agent should follow these rules:

1. **Do not modify production AWS infrastructure without an explicit safe plan.**
2. **Do not run `terraform apply` on production automatically.**
3. **Never hard-code secrets.**
4. **Do not commit Terraform state.**
5. **Inspect existing infrastructure before attempting imports.**
6. **Prefer development/staging resources for initial implementation.**
7. **Run `terraform fmt`, `terraform validate`, and `terraform plan` before proposing infrastructure changes.**
8. **Show potentially destructive Terraform plans clearly.**
9. **Do not accept unexplained resource replacement.**
10. **Keep GitHub Actions responsible for application CI/CD.**
11. **Keep Terraform responsible for infrastructure.**
12. **Use least-privilege IAM.**
13. **Prefer GitHub Actions OIDC over long-lived AWS credentials.**
14. **Do not over-engineer modules before repeated patterns exist.**
15. **Document every resource that Terraform begins managing.**
16. **Do not refactor unrelated application code while introducing Terraform.**
17. **Make Terraform adoption incremental and easy to review.**
18. **Preserve existing working infrastructure unless replacement is explicitly intended.**

---

# Recommended Initial PRs

## PR 1 — Terraform Foundation

```text
infra/terraform/
├── providers.tf
├── variables.tf
├── outputs.tf
└── README.md
```

Add:

- Terraform/AWS provider
- repository `.gitignore` rules
- formatting/validation instructions
- no production resources

---

## PR 2 — Development S3

Add:

```text
s3.tf
```

Provision a development bucket with:

- blocked public access
- appropriate CORS
- project/environment tags

---

## PR 3 — Development Database

Add:

```text
rds.tf
security-groups.tf
```

Provision:

```text
Backend SG
    ↓ TCP 5432
RDS SG
    ↓
Development PostgreSQL
```

Use secure credential handling.

---

## PR 4 — IAM

Add:

```text
iam.tf
```

Create only the permissions necessary for the Terraform-managed development environment.

---

## PR 5 — Elastic Beanstalk Development Environment

Add:

```text
elastic-beanstalk.tf
```

Provision development/staging backend infrastructure.

Connect the existing deployment workflow to this environment.

---

## PR 6 — Terraform CI

Add:

```text
.github/workflows/terraform.yml
```

For pull requests:

```text
terraform fmt -check
terraform init
terraform validate
terraform plan
```

Do not automatically apply production changes.

---

## PR 7 — Remote State

Move shared Terraform state to a remote backend.

Protect against simultaneous applies.

---

## PR 8+ — Production Imports

Gradually import:

```text
S3
IAM
Security Groups
RDS
Elastic Beanstalk
Networking
```

Only after the development Terraform workflow has proved reliable.

---

# Final Target Architecture

```text
                        GitHub
                           │
                 Pull Requests / Merge
                           │
           ┌───────────────┴────────────────┐
           │                                │
           ▼                                ▼
    Application CI                    Terraform CI
    GitHub Actions                    GitHub Actions
           │                                │
     ┌─────┴─────┐                    fmt / validate
     │           │                         plan
     ▼           ▼                           │
  Frontend     Backend                       │
  Next.js    Spring Boot                     │
     │       Maven/JUnit                     │
     │         Docker                        │
     │           │                           │
     ▼           │                           ▼
   Vercel        │                       Terraform
                 │                           │
                 ▼                           ▼
             Deployment                     AWS
                 │                ┌──────────┼──────────┐
                 │                │          │          │
                 │               S3         RDS        IAM
                 │                           │
                 └───────────────────────────┼─────────────
                                             ▼
                                      Elastic Beanstalk
```

---

# Definition of Done for Terraform Adoption

Terraform adoption should be considered mature when:

- AWS infrastructure definitions live in Git
- important infrastructure is reproducible
- state is remote and protected
- production infrastructure changes require review
- CI runs Terraform checks on infrastructure PRs
- GitHub uses short-lived AWS authentication where practical
- production RDS/S3/EB resources have appropriate protection
- manual AWS Console changes are minimized
- Terraform plans are reviewed before apply
- application CI/CD and infrastructure provisioning remain cleanly separated
- infrastructure changes can be explained from Git history

---

# Agent Starting Instruction

Start by inspecting the repository and documenting the current infrastructure and deployment assumptions.

Then implement **Phase 1 only** unless the current task explicitly requests further phases.

Do not attempt to recreate, import, replace, or modify production AWS resources during the initial Terraform setup.

The first goal is to establish a clean, safe Terraform foundation that can later grow into full Infrastructure-as-Code management for CampusVibe.
