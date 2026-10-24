/**
 * scripts/check-brand.mjs
 * 
 * CI verification script that confirms Forge does not appear in visible
 * UI text, page titles, or user-facing documentation outside approved exceptions.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const DENYLIST_DIRS = new Set(['node_modules', '.git', '.turbo', 'dist', '.gemini', 'tests']);
const DENYLIST_FILES = new Set(['package-lock.json', 'rename-brand.mjs', 'check-brand.mjs', 'rename-inventory.json']);

// Allowed exceptions: internal protocol schemas, package names, internal imports
const ALLOWED_EXCEPTION_PATTERNS = [
  /@forge\//,                         // Monorepo package scope
  /"name":\s*"@?forge/,              // Package names
  /ForgeEvent/,                       // Protocol event type
  /ProtocolEventType/,
  /from '\.\.?\/.*types\.js'/,
  /\.forge[\\\/]sessions/,
  /\.forge/,                          // Backward compatibility reads
  /git config/,
  /git rev-parse/,
  /["']forge["']\s+is\s+now\s+["']omega["']/i,  // CLI deprecated alias notice (PRD Section 9 & 25)
  /invokedBin === ['"]forge['"]/,     // CLI alias check (PRD Section 9 & 25)
  /Deprecated alias/i,                // Phase V1 CLI alias comments
  /forge[_:]/,                        // LocalStorage migration prefixes (PRD Section 9 & 25)
  /replace\(\/\^forge/,               // LocalStorage migration regex
];

let violations = [];

function checkFile(filePath) {
  const relPath = path.relative(rootDir, filePath).replace(/\\/g, '/');
  // Only check user-facing files (HTML, CSS, UI JS, README, CLI commands)
  const isUserFacing = 
    relPath.includes('packages/dashboard/public/') ||
    relPath.includes('README.md') ||
    relPath.includes('packages/cli/src/');

  if (!isUserFacing) return;

  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split('\n');

  lines.forEach((line, idx) => {
    // Check if line contains Forge / forge in visible text
    if (/forge/i.test(line)) {
      const isAllowed = ALLOWED_EXCEPTION_PATTERNS.some(p => p.test(line)) ||
                        line.includes('deprecated') ||
                        line.includes('legacy') ||
                        line.includes('backward compatibility');
      if (!isAllowed) {
        violations.push({
          file: relPath,
          line: idx + 1,
          content: line.trim(),
        });
      }
    }
  });
}

function scan(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!DENYLIST_DIRS.has(entry.name)) {
        scan(path.join(dir, entry.name));
      }
    } else {
      if (DENYLIST_FILES.has(entry.name)) continue;
      if (entry.name.endsWith('.png') || entry.name.endsWith('.ico') || entry.name.endsWith('.woff2') || entry.name.endsWith('.docx')) continue;
      checkFile(path.join(dir, entry.name));
    }
  }
}

scan(rootDir);

console.log('🔍 Checking for unauthorized "Forge" brand text in user-facing surfaces...');
if (violations.length > 0) {
  console.error(`\n❌ Found ${violations.length} brand violations:`);
  violations.forEach(v => {
    console.error(`  - \x1b[33m${v.file}:${v.line}\x1b[0m: ${v.content}`);
  });
  console.error('\nRun `node scripts/rename-brand.mjs --apply` or fix remaining instances.\n');
  process.exit(1);
} else {
  console.log('✅ No unauthorized "Forge" brand text found. All user-facing surfaces verified as Omega!');
  process.exit(0);
}
