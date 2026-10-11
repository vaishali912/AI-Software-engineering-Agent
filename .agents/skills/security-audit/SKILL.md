---
name: security-audit
description: "Perform comprehensive security assessments, threat modeling, secret scanning, input sanitization checks, and permission vulnerability audits across codebases."
---

# Security Audit

This skill provides a structured methodology to inspect, identify, and mitigate security vulnerabilities across code, configurations, dependencies, and agent tools.

## When to Use
- Reviewing pull requests, API endpoints, tool executors, or authentication flows.
- Auditing against OWASP Top 10, CWE top weaknesses, and AI agent security hazards (prompt injection, SSRF, arbitrary code execution).
- Verifying secret hygiene, credential management, and environment isolation.

## Security Audit Checklist

### 1. Secrets & Credentials Detection
- Scan for hardcoded API keys (`sk-...`, AWS keys `AKIA...`, GCP service account keys, private keys, passwords).
- Ensure `.env` and sensitive configurations are explicitly included in `.gitignore`.
- Verify secrets are injected via secure environment variables or vault secret managers.

### 2. Injection & Command Execution
- **Shell Injection**: Check `exec`, `spawn`, `subprocess.run`, `run_command` calls. Ensure inputs are parameterized or strictly validated against an allowlist of commands.
- **SQL / NoSQL Injection**: Verify all database queries use parameterized queries, ORM query builders, or prepared statements.
- **Path Traversal**: Ensure file paths passed to read/write tools are resolved, checked against `workspaceRoot`, and cannot navigate outside via `../` or symlinks.

### 3. Agent & LLM Vulnerabilities
- **Prompt Injection**: Ensure untrusted data (file contents, commit logs, external web scrapes) is delineated and does not override agent instruction hierarchy.
- **Tool Privilege Escalation**: Verify that sensitive tools (write, delete, shell execution) have strict permission gates or human-in-the-loop approval.
- **Output Redaction**: Check that API tokens and PII are redacted before persisting transcripts or sending data to external gateways.

### 4. Authentication, Authorization & Boundaries
- Verify role-based access control (RBAC) checks on every protected endpoint.
- Ensure tenant isolation (org-level or user-level scoping on database queries).
