# Connecting GitHub Actions to AWS with OIDC

**Code as of:** `04788e7` plus the uncommitted `deploy-backend.yml` this runbook sets up · 2026-12-05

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
      "Sid": "CopyBundleIntoTheEnvironment",
      "Effect": "Allow",
      "Action": [
        "s3:PutObject",
        "s3:PutObjectAcl",
        "s3:DeleteObject"
      ],
      "Resource": [
        "arn:aws:s3:::elasticbeanstalk-ca-central-1-<account>/resources/environments/e-ep7prttpws/_runtime/*",
        "arn:aws:s3:::elasticbeanstalk-ca-central-1-<account>/resources/_runtime/_embedded_extensions/CampusVibe/*"
      ]
    },
    {
      "Sid": "TheEnvironmentLogGroups",
      "Effect": "Allow",
      "Action": [
        "logs:CreateLogGroup",
        "logs:PutRetentionPolicy"
      ],
      "Resource": "arn:aws:logs:ca-central-1:<account>:log-group:/aws/elasticbeanstalk/CampusVibe-Backend-Prod/*"
    },
    {
      "Sid": "ReadServiceBucket",
      "Effect": "Allow",
      "Action": [
        "s3:GetObject",
        "s3:GetObjectAcl",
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
        "cloudformation:DescribeStackEvents",
        "cloudformation:ListStackResources",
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
        "ec2:DescribeAddresses",
        "ec2:DescribeAvailabilityZones",
        "ec2:DescribeLaunchTemplates",
        "ec2:DescribeLaunchTemplateVersions",
        "ec2:DescribeSubnets",
        "ec2:DescribeVpcs"
      ],
      "Resource": "*"
    }
  ]
}
```

What it cannot do: create, terminate or reconfigure any environment, touch
IAM, RDS, the media bucket or networking, or write to the service bucket
outside `github-deploys/` and Elastic Beanstalk's `_runtime/` folders for this
environment and application. The `Describe*` actions are account-wide because
AWS does not support scoping them; they read, never change.

If the first run fails with `AccessDenied`, the error names the action and the
resource. Add exactly that action, scoped as tightly as the action allows, and
record it here with the date.

- **2026-12-27, `s3:GetObjectAcl`** on the service bucket. Run 52140444439
  logged in and registered the version, then Elastic Beanstalk refused the
  update: it reads the bundle's ACL with the caller's permissions. Production
  was not touched.
- **2026-12-27, `s3:PutObject` and `s3:PutObjectAcl`** on
  `resources/environments/e-ep7prttpws/_runtime/*`. The third attempt of the
  same run was refused while Elastic Beanstalk copied the bundle there with the
  caller's permissions. The error proves the copy is refused, not which action:
  `PutObjectAcl` is included because the ACL is read just before the copy.
- **2026-12-27, the rest at once.** The fourth attempt copied the bundle, then
  failed before the server update and could not clean up
  (`s3:DeleteObject`), leaving the environment Red with the old version
  still serving. Each partial failure can do that, so the remaining gaps were
  read from CloudTrail instead of found one at a time: the calls Elastic
  Beanstalk made for the last manual deploy (2026-11-26 21:08 UTC) that this
  role lacked. Added `cloudformation:DescribeStackEvents` and
  `ListStackResources`, five `ec2:Describe*`, `logs:CreateLogGroup` and
  `PutRetentionPolicy`, and writes to
  `resources/_runtime/_embedded_extensions/CampusVibe/`. S3 object calls are
  not in CloudTrail; that last path is inferred from the objects each earlier
  deploy left there.
- **2026-12-27, first green deploy** on attempt 5 with that policy. One denial
  remains, `ec2:DeleteLaunchTemplateVersions`: cleanup of old launch template
  versions, logged as an error but not failing the deploy. **Not granted**;
  Arpan's to decide.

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
