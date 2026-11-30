variable "aws_region" {
  description = "AWS region CampusVibe runs in. Verified against the account on 2026-11-29."
  type        = string
  default     = "ca-central-1"
}

variable "environment" {
  description = "Value of the Environment tag. Matches the tag already on the production resources."
  type        = string
  default     = "Production"
}

variable "media_bucket_name" {
  description = "The one media bucket (ADR-012). The backend reads it from AWS_S3_BUCKET."
  type        = string
  default     = "campusvibe-prod-media"
}
