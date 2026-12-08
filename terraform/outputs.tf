output "public_ip" {
  description = "Public IPv4 address of the AegisInvest AI EC2 instance"
  value       = aws_instance.aegis_server.public_ip
}

output "app_url" {
  description = "Public HTTP URL for accessing the AegisInvest AI dashboard"
  value       = "http://${aws_instance.aegis_server.public_ip}"
}
