# campusvibe-prod-media — created by hand 2026-09, imported 2026-11-29.
# This describes the bucket as it already was; the import changed only the
# ManagedBy tag. See .claude/rules/aws-handling.md for why each setting is so.
#
# Deliberately absent:
#   - CORS: no browser calls the bucket; uploads and reads stream through the
#     API (ADR-007, ADR-010). Do not add a rule.
#   - Bucket policy: access is the EB instance role's inline grant, nothing else.
#   - Versioning and lifecycle: not enabled on the live bucket. Turning
#     versioning on is a behaviour change (BUG-039's edge), not an import.

resource "aws_s3_bucket" "media" {
  bucket = var.media_bucket_name

  lifecycle {
    prevent_destroy = true
  }
}

resource "aws_s3_bucket_public_access_block" "media" {
  bucket = aws_s3_bucket.media.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_ownership_controls" "media" {
  bucket = aws_s3_bucket.media.id

  rule {
    object_ownership = "BucketOwnerEnforced"
  }
}

resource "aws_s3_bucket_server_side_encryption_configuration" "media" {
  bucket = aws_s3_bucket.media.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
    bucket_key_enabled = true
  }
}
