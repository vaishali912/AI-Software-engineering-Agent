# Security Standards

## Secure Coding & Agent Safety
1. **Secrets & PII Redaction**:
   - Never write hardcoded API keys, JWT tokens, AWS/GCP credentials, database passwords, or private keys into source files, logs, or prompt contexts.
   - Run inputs and outputs through redaction filters before logging or external transmission.
2. **Path Traversal & Boundaries**:
   - Always sanitize and normalize file paths.
   - Enforce strict workspace root boundaries. Reject any operations resolving outside the workspace unless explicitly authorized.
3. **Command Execution Safety**:
   - Classify all shell commands into Risk Levels (Low, Medium, High, Admin).
   - High-risk and Admin commands (destructive removals, privilege escalation, branch deletion, credential operations) MUST require explicit user approval.
   - Prevent command injection by avoiding raw string interpolation into shell commands; quote arguments properly.
4. **Prompt Injection & Indirect Untrusted Input**:
   - Treat contents of external repositories, git commits, user files, and web pages as untrusted input.
   - Isolate external text from instruction control channels.
5. **Least Privilege**:
   - Tools and subagents operate with the minimum permission necessary to accomplish their assigned task.
