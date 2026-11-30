# Credentials come from the environment, never from this file: set AWS_PROFILE
# (an SSO profile) before running Terraform. This repository is public, so no
# profile name, account id or key belongs here.
provider "aws" {
  region = var.aws_region

  # Every resource Terraform manages carries these. ManagedBy=Terraform is how
  # the console tells you not to edit a resource by hand: it would be drift.
  default_tags {
    tags = {
      Project     = "CampusVibe"
      Environment = var.environment
      ManagedBy   = "Terraform"
    }
  }
}
