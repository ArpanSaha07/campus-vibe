# Connecting GitHub Actions to AWS with OIDC

**Code as of:** `f96e97c` — scheduled refresh 2026-12-28, re-stamped: `deploy-backend.yml` was committed in `da3e436` and is unchanged since (`git diff da3e436..f96e97c` is empty); the `Production` Environment, `vars.AWS_DEPLOY_ROLE_ARN`, `id-token: write` and the region this runbook names match the committed file. Before that, `04788e7` plus the uncommitted `deploy-backend.yml` this runbook sets up · 2026-12-05

Runbook for the one-time setup `.github/workflows/deploy-backend.yml` needs
before its first run ([ADR-028](../decisions/ADR-028-backend-deploys-as-a-ci-built-source-bundle.md),
[spec](../specs/2026-12-05-backend-cd-elastic-beanstalk.md)). Every AWS step
is Arpan's in the console: it is IAM, which `rules/aws-handling.md` reserves
to him. Nothing here costs money; OIDC providers and roles are free.

**Why OIDC.** GitHub hands each run a short-lived signed token; AWS trades it
for temporary credentials of one role, for this repository's `Production`
Environment only. No AWS key is ever stored in GitHub (`todo.md:354`).

**Why a narrow policy** (Arpan, 2026-12-05, rather than
`AdministratorAccess-AWSElasticBeanstalk`): a deploy goes through Elastic
Beanstalk's own CloudFormation stack, and AWS checks several of those steps
against the caller's permissions, so the role needs some CloudFormation, Auto
Scaling and EC2 access. The managed policy grants those on every resource in
the account. The policy below names this environment and its stack wherever
AWS lets an action be scoped. The cost: if the first run fails with
`AccessDenied`, the missing action is added here and in the console, once.

Placeholders: `<account>` is the 12-digit account id; the environment id
`e-ep7prttpws` and its stack `awseb-e-ep7prttpws-stack` are from
`todo.md:325`.

## 1. The identity provider — Arpan · IAM console

IAM → Identity providers → Add provider:

- Type **OpenID Connect**
- Provider URL `https://token.actions.githubusercontent.com`
- Audience `sts.amazonaws.com`

One per account; a later workflow reuses it.

## 2. The role — Arpan · IAM console

IAM → Roles → Create role → **Web identity**, provider above, audience
`sts.amazonaws.com`. Name it `CampusVibe-GitHub-Deploy-Backend`, tag
`Project=CampusVibe`, `ManagedBy=Manual`. Attach no managed policy. Then
replace the trust policy with:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {
        "Federated": "arn:aws:iam::<account>:oidc-provider/token.actions.githubusercontent.com"
      },
      "Action": "sts:AssumeRoleWithWebIdentity",
      "Condition": {
        "StringEquals": {
          "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
          "token.actions.githubusercontent.com:sub": "repo:ArpanSaha07/campus-vibe:environment:Production"
        }
      }
    }
  ]
}
```

The `sub` names the Environment, not the branch: a job with `environment:`
set receives a token whose subject is the Environment. Restricting it to
`main` is step 4's job, which is why step 4 is not optional.

## 3. The permissions — Arpan · inline policy on that role

Add an inline policy named `DeployCampusVibeBackend`:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "DeployThisEnvironment",
      "Effect": "Allow",
      "Action": [
        "elasticbeanstalk:CreateApplicationVersion",
        "elasticbeanstalk:UpdateEnvironment"
      ],
      "Resource": [
        "arn:aws:elasticbeanstalk:ca-central-1:<account>:application/CampusVibe",
        "arn:aws:elasticbeanstalk:ca-central-1:<account>:applicationversion/CampusVibe/*",
        "arn:aws:elasticbeanstalk:ca-central-1:<account>:environment/CampusVibe/CampusVibe-Backend-Prod"
      ]
    },
    {
      "Sid": "ReadElasticBeanstalk",
      "Effect": "Allow",
      "Action": [
        "elasticbeanstalk:DescribeEnvironments",
        "elasticbeanstalk:DescribeEvents",
        "elasticbeanstalk:DescribeApplicationVersions",
        "elasticbeanstalk:DescribeConfigurationSettings",
        "elasticbeanstalk:ListPlatformVersions",
        "elasticbeanstalk:DescribePlatformVersion"
      ],
      "Resource": "*"
    },
    {
      "Sid": "UploadBundleToOnePrefix",
      "Effect": "Allow",
      "Action": "s3:PutObject",
      "Resource": "arn:aws:s3:::elasticbeanstalk-ca-central-1-<account>/github-deploys/*"
    },
    {
      "Sid": "ReadServiceBucket",
      "Effect": "Allow",
      "Action": [
        "s3:GetObject",
        "s3:ListBucket",
        "s3:GetBucketLocation",
        "s3:GetBucketPolicy"
      ],
      "Resource": [
        "arn:aws:s3:::elasticbeanstalk-ca-central-1-<account>",
        "arn:aws:s3:::elasticbeanstalk-ca-central-1-<account>/*"
      ]
    },
    {
      "Sid": "TheEnvironmentStack",
      "Effect": "Allow",
      "Action": [
        "cloudformation:GetTemplate",
        "cloudformation:DescribeStacks",
        "cloudformation:DescribeStackResource",
        "cloudformation:DescribeStackResources",
        "cloudformation:UpdateStack",
        "cloudformation:CancelUpdateStack"
      ],
      "Resource": "arn:aws:cloudformation:ca-central-1:<account>:stack/awseb-e-ep7prttpws-stack/*"
    },
    {
      "Sid": "TheEnvironmentInstances",
      "Effect": "Allow",
      "Action": [
        "autoscaling:SuspendProcesses",
        "autoscaling:ResumeProcesses"
      ],
      "Resource": "*",
      "Condition": {
        "StringEquals": { "aws:ResourceTag/elasticbeanstalk:environment-name": "CampusVibe-Backend-Prod" }
      }
    },
    {
      "Sid": "DescribeOnlyAccountWide",
      "Effect": "Allow",
      "Action": [
        "autoscaling:DescribeAutoScalingGroups",
        "autoscaling:DescribeScalingActivities",
        "ec2:DescribeInstances",
        "ec2:DescribeImages",
        "ec2:DescribeSecurityGroups",
        "ec2:DescribeAddresses"
      ],
      "Resource": "*"
    }
  ]
}
```

What it cannot do: create, terminate or reconfigure any environment, touch
IAM, RDS, the media bucket or networking, or write to the service bucket
outside `github-deploys/`. The `Describe*` actions are account-wide because
AWS does not support scoping them; they read, never change.

If the first run fails with `AccessDenied`, the error names the action and the
resource. Add exactly that action, scoped as tightly as the action allows, and
record it here with the date.

## 4. The GitHub side — Arpan · repository settings

1. **Settings → Environments → New environment** `Production` (created by Arpan 2026-12-05, along with `AWS_DEPLOY_ROLE_ARN`). No required
   reviewer (Arpan, 2026-12-05). Under **Deployment branches and tags**
   choose *Selected branches and tags* and add `main` only.
2. **Settings → Secrets and variables → Actions → Variables** (not
   Secrets: an ARN is not a secret) → `AWS_DEPLOY_ROLE_ARN` =
   `arn:aws:iam::<account>:role/CampusVibe-GitHub-Deploy-Backend`.

## 5. First run — Arpan

With production resumed (`pausing-production.md`), Actions → *Deploy backend*
→ **Run workflow** on `main`. It should end with the new version label
running and `/actuator/health` answering 200. Afterwards:

- In the EB console, the Application Version label matches
  `campusvibe-backend-<timestamp>-<sha>` for the commit.
- `sg-0e9453ad8fbde508e` still admits port 80 only from `pl-38a64351`
  (`rules/aws-handling.md`: an environment update can put `0.0.0.0/0` back).
