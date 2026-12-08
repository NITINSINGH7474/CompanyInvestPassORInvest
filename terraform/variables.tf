variable "aws_region" {
  description = "AWS region where the EC2 instance and networking resources will be provisioned"
  type        = string
  default     = "ap-south-1"
}

variable "instance_type" {
  description = "EC2 instance type (t3.small recommended for Next.js production builds)"
  type        = string
  default     = "t3.small"
}

variable "key_name" {
  description = "Name of the AWS EC2 SSH key pair"
  type        = string
  default     = "aegis-invest-key"
}

variable "public_key_path" {
  description = "Path to the SSH public key file on the control node"
  type        = string
  default     = "~/.ssh/aegis-invest-key.pub"
}
