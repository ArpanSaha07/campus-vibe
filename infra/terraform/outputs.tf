output "media_bucket_name" {
  description = "Set as AWS_S3_BUCKET on the Elastic Beanstalk environment."
  value       = aws_s3_bucket.media.bucket
}

output "media_bucket_arn" {
  description = "For IAM policies that grant the backend access to media."
  value       = aws_s3_bucket.media.arn
}
