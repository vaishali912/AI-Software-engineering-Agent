/**
 * Secret and PII redaction filter (SAF-4).
 *
 * Scans outbound context (text being sent to models) for secrets
 * and PII patterns, redacting or blocking them.
 *
 * This runs before any text is sent to the model gateway.
 */

/** Redaction result */
export interface RedactionResult {
  text: string;
  redacted: boolean;
  findings: RedactionFinding[];
}

/** A single redaction finding */
export interface RedactionFinding {
  type: string;
  original: string;
  position: number;
}

/** Named pattern for secret/PII detection */
interface DetectionPattern {
  name: string;
  pattern: RegExp;
  replacement: string;
}

/** Patterns for detecting secrets and sensitive data */
const SECRET_PATTERNS: DetectionPattern[] = [
  // API Keys and tokens
  {
    name: 'AWS Access Key',
    pattern: /\b(AKIA[0-9A-Z]{16})\b/g,
    replacement: '[REDACTED_AWS_KEY]',
  },
  {
    name: 'AWS Secret Key',
    pattern: /\b([A-Za-z0-9/+=]{40})\b/g,
    replacement: '[REDACTED_AWS_SECRET]',
  },
  {
    name: 'OpenAI API Key',
    pattern: /\b(sk-[A-Za-z0-9_\-]{20,})\b/g,
    replacement: '[REDACTED_OPENAI_KEY]',
  },
  {
    name: 'GitHub Token',
    pattern: /\b(gh[pousr]_[A-Za-z0-9_]{36,})\b/g,
    replacement: '[REDACTED_GITHUB_TOKEN]',
  },
  {
    name: 'Generic API Key',
    pattern: /\b(api[_-]?key|apikey|api[_-]?secret|api[_-]?token)\s*[:=]\s*['"]?([A-Za-z0-9_\-]{20,})['"]?/gi,
    replacement: '$1=[REDACTED]',
  },
  {
    name: 'Bearer Token',
    pattern: /Bearer\s+[A-Za-z0-9\-._~+/]+=*/g,
    replacement: 'Bearer [REDACTED]',
  },
  {
    name: 'Private Key',
    pattern: /-----BEGIN (RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----[\s\S]*?-----END (RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----/g,
    replacement: '[REDACTED_PRIVATE_KEY]',
  },
  {
    name: 'JWT',
    pattern: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g,
    replacement: '[REDACTED_JWT]',
  },
  // Connection strings
  {
    name: 'Database URL',
    pattern: /(postgres|mysql|mongodb|redis|amqp):\/\/[^\s'"]+/gi,
    replacement: '[REDACTED_DB_URL]',
  },
  // Passwords in URLs or assignments
  {
    name: 'Password Assignment',
    pattern: /(password|passwd|pwd|secret)\s*[:=]\s*['"]?[^\s'"]{8,}['"]?/gi,
    replacement: '$1=[REDACTED]',
  },
];

/** Patterns for detecting PII */
const PII_PATTERNS: DetectionPattern[] = [
  {
    name: 'Email Address',
    pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g,
    replacement: '[REDACTED_EMAIL]',
  },
  {
    name: 'Phone Number',
    pattern: /\b(\+?1?[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b/g,
    replacement: '[REDACTED_PHONE]',
  },
  {
    name: 'SSN',
    pattern: /\b\d{3}-\d{2}-\d{4}\b/g,
    replacement: '[REDACTED_SSN]',
  },
  {
    name: 'Credit Card',
    pattern: /\b\d{4}[-\s]?\d{4}[-\s]?\d{4}[-\s]?\d{4}\b/g,
    replacement: '[REDACTED_CC]',
  },
];

/**
 * Scan text for secrets and PII, returning redacted text
 * and a list of findings.
 *
 * @param text - The text to scan
 * @param redactPII - Whether to also redact PII (default: true)
 */
export function redactSecrets(text: string, redactPII: boolean = true): RedactionResult {
  let result = text;
  const findings: RedactionFinding[] = [];

  // Apply secret patterns
  for (const { name, pattern, replacement } of SECRET_PATTERNS) {
    const regex = new RegExp(pattern.source, pattern.flags);
    let match;

    while ((match = regex.exec(text)) !== null) {
      findings.push({
        type: name,
        original: match[0].substring(0, 10) + '...',
        position: match.index,
      });
    }

    result = result.replace(new RegExp(pattern.source, pattern.flags), replacement);
  }

  // Apply PII patterns if enabled
  if (redactPII) {
    for (const { name, pattern, replacement } of PII_PATTERNS) {
      const regex = new RegExp(pattern.source, pattern.flags);
      let match;

      while ((match = regex.exec(text)) !== null) {
        findings.push({
          type: name,
          original: match[0].substring(0, 10) + '...',
          position: match.index,
        });
      }

      result = result.replace(new RegExp(pattern.source, pattern.flags), replacement);
    }
  }

  return {
    text: result,
    redacted: findings.length > 0,
    findings,
  };
}

/**
 * Check if text contains any secrets or PII without redacting.
 * Useful for fast pre-checks.
 */
export function containsSecrets(text: string): boolean {
  for (const { pattern } of [...SECRET_PATTERNS, ...PII_PATTERNS]) {
    if (new RegExp(pattern.source, pattern.flags).test(text)) {
      return true;
    }
  }
  return false;
}
