# Resources that existed before Terraform, adopted with import blocks.
# Kept after the import as the record of what was adopted and when: once a
# resource is in state, its import block is a no-op.

# 2026-11-29 — the media bucket and its three configuration resources.
import {
  to = aws_s3_bucket.media
  id = var.media_bucket_name
}

import {
  to = aws_s3_bucket_public_access_block.media
  id = var.media_bucket_name
}

import {
  to = aws_s3_bucket_ownership_controls.media
  id = var.media_bucket_name
}

import {
  to = aws_s3_bucket_server_side_encryption_configuration.media
  id = var.media_bucket_name
}
