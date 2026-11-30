# State lives in S3, never in Git: it holds every managed attribute in
# plaintext. Partial configuration — the bucket name comes from a gitignored
# backend.hcl (copy backend.hcl.example):
#
#   terraform init -backend-config=backend.hcl
#
# The state bucket itself is not managed here. It was created by hand on
# 2026-11-29 (versioned, private, SSE-S3), because a state cannot safely hold
# the bucket it is stored in.
terraform {
  backend "s3" {
    key          = "campusvibe/prod/terraform.tfstate"
    region       = "ca-central-1"
    encrypt      = true
    use_lockfile = true
  }
}
