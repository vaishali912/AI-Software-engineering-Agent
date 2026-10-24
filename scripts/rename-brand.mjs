/**
 * scripts/rename-brand.mjs
 * 
 * Tooling for brand renaming from Forge to Omega.
 * Supports --dry-run (default) and --apply.
 * Respects approved exceptions (package names, import paths, API routes, protocol types).
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const isApply = process.argv.includes('--apply');
console.log(`\x1b[1m\x1b[34mOmega Brand Renamer\x1b[0m (Mode: ${isApply ? '\x1b[32mAPPLY\x1b[0m' : '\x1b[33mDRY-RUN\x1b[0m'})\n`);

// Denylist: directories and files NEVER to touch
const DENYLIST_DIRS = new Set(['node_modules', '.git', '.turbo', 'dist', '.gemini']);
const DENYLIST_FILES = new Set(['package-lock.json']);

// Approved Exceptions (cataloged for user approval - do not rename backend protocol identifiers or packages)
const APPROVED_EXCEPTION_PATTERNS = [
  /@forge\//,                         // Monorepo package scope (@forge/agent-core, etc.)
  /"name":\s*"@?forge/,              // Package name in package.json
  /ForgeEvent/,                       // Protocol event interface
  /ProtocolEventType/,
  /from '\.\.?\/.*types\.js'/,        // Internal type imports
  /\.forge[\\\/]sessions/,            // Existing persisted session file paths
  /git config/,
  /git rev-parse/,
];

const inventory = {
  timestamp: new Date().toISOString(),
  approvedExceptions: [],
  renamedItems: [],
  skippedItems: [],
  summary: {},
};

// Target text replacements for user-facing surfaces
const TEXT_REPLACEMENTS = [
  // Titles & headings
  { pattern: /Forge — AI Software Engineering Agent/g, replacement: 'Omega — AI Software Engineering Agent' },
  { pattern: /Forge AI Engineering Agent/g, replacement: 'Omega AI Engineering Agent' },
  { pattern: /Forge AI Software Engineering Agent/g, replacement: 'Omega AI Software Engineering Agent' },
  { pattern: /Forge Studio/g, replacement: 'Omega Studio' },
  { pattern: /Forge Live Server/g, replacement: 'Omega Live Server' },
  { pattern: /Forge Live Sandbox/g, replacement: 'Omega Live Sandbox' },
  { pattern: /Forge Autonomous Studio/g, replacement: 'Omega Autonomous Studio' },
  { pattern: /Forge Sandbox/g, replacement: 'Omega Sandbox' },
  { pattern: /Forge Proof/g, replacement: 'Omega Proof' },
  { pattern: /Forge CLI/g, replacement: 'Omega CLI' },
  { pattern: /Forge Agent Core/g, replacement: 'Omega Agent Core' },
  { pattern: /'forge-local-frontier'/g, replacement: "'omega-local-frontier'" },
  { pattern: /name:\s*'forge'/g, replacement: "name: 'omega'" },
  { pattern: /forge live/g, replacement: 'omega live' },
];

function isApprovedException(line, filePath) {
  if (filePath.includes('protocol') && /ForgeEvent/.test(line)) return true;
  if (/package\.json$/.test(filePath) && /"@forge\//.test(line)) return true;
  if (/package\.json$/.test(filePath) && /"name":\s*"@forge/.test(line)) return true;
  if (/package\.json$/.test(filePath) && /"name":\s*"forge"/.test(line)) return true;
  if (/package\.json$/.test(filePath) && /"forge":/.test(line)) return true;
  return APPROVED_EXCEPTION_PATTERNS.some((p) => p.test(line));
}

function processFile(filePath) {
  const relPath = path.relative(rootDir, filePath).replace(/\\/g, '/');
  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split('\n');
  let modifiedContent = content;
  let fileHasChange = false;

  lines.forEach((line, lineIdx) => {
    if (/forge/i.test(line)) {
      if (isApprovedException(line, relPath)) {
        inventory.approvedExceptions.push({
          file: relPath,
          line: lineIdx + 1,
          content: line.trim(),
          reason: 'Approved internal exception (package name, protocol type, or persisted path)',
        });
      } else {
        inventory.renamedItems.push({
          file: relPath,
          line: lineIdx + 1,
          before: line.trim(),
        });
      }
    }
  });

  // Apply safe replacements if in apply mode
  if (isApply) {
    let updated = content;
    for (const { pattern, replacement } of TEXT_REPLACEMENTS) {
      if (pattern.test(updated)) {
        updated = updated.replace(pattern, replacement);
        fileHasChange = true;
      }
    }
    if (fileHasChange) {
      fs.writeFileSync(filePath, updated, 'utf8');
      console.log(`  ✔ Updated: \x1b[36m${relPath}\x1b[0m`);
    }
  }
}

function walkDir(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!DENYLIST_DIRS.has(entry.name)) {
        walkDir(path.join(dir, entry.name));
      }
    } else {
      if (DENYLIST_FILES.has(entry.name)) continue;
      if (entry.name.endsWith('.png') || entry.name.endsWith('.ico') || entry.name.endsWith('.woff2') || entry.name.endsWith('.docx')) continue;
      processFile(path.join(dir, entry.name));
    }
  }
}

walkDir(rootDir);

inventory.summary = {
  totalApprovedExceptions: inventory.approvedExceptions.length,
  totalRenamedTargets: inventory.renamedItems.length,
};

// Save inventory JSON
const inventoryPath = path.join(rootDir, 'scripts/rename-inventory.json');
fs.writeFileSync(inventoryPath, JSON.stringify(inventory, null, 2), 'utf8');
console.log(`\n📄 Saved inventory to \x1b[36m${inventoryPath}\x1b[0m`);
console.log(`  - Approved exceptions recorded: ${inventory.summary.totalApprovedExceptions}`);
console.log(`  - Renamed targets identified: ${inventory.summary.totalRenamedTargets}\n`);
