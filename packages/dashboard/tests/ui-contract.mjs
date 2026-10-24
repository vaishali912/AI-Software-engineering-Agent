/**
 * UI Contract Check Script for Omega / Forge Dashboard
 * 
 * Verifies that all required IDs in index.html and essential functions/endpoints
 * in app.js remain intact according to PRD Part 3 Section 33.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const htmlPath = path.resolve(__dirname, '../public/index.html');
const jsPath = path.resolve(__dirname, '../public/app.js');

if (!fs.existsSync(htmlPath)) {
  console.error(`❌ Missing index.html at ${htmlPath}`);
  process.exit(1);
}

if (!fs.existsSync(jsPath)) {
  console.error(`❌ Missing app.js at ${jsPath}`);
  process.exit(1);
}

const htmlContent = fs.readFileSync(htmlPath, 'utf8');
const jsContent = fs.readFileSync(jsPath, 'utf8');

const REQUIRED_HTML_IDS = [
  'task-input',
  'btn-run-task',
  'dag-progress-badge',
  'dag-progress-bar',
  'dag-milestones-container',
  'node-m1',
  'node-m2',
  'node-m3',
  'node-m4',
  'node-m5',
  'approval-banner',
  'btn-approve',
  'btn-approve-all',
  'btn-reject',
  'btn-quick-undo',
  'btn-quick-undo-tab',
  'tab-checkpoints',
  'checkpoints-list',
  'tab-preview',
  'sandbox-iframe',
  'tab-explorer',
  'workspace-file-tree',
  'code-viewer-content',
  'btn-copy-code',
  'tab-terminal',
  'terminal-stream-pre',
  'btn-clear-terminal',
  'btn-clear-feed',
  'chk-auto-scroll',
];

const REQUIRED_JS_REFERENCES = [
  'handleRunTask',
  'setupQuickChips',
  '/api/status',
  '/api/dag',
  '/api/events',
  'handleServerEvent',
  'updateTaskDag',
  'orchestrator',
  'architect',
  'developer',
  'qa',
];

let failed = false;

console.log('🔍 Checking HTML DOM element IDs (Section 33)...');
for (const id of REQUIRED_HTML_IDS) {
  // Check for id="..." or id='...' in HTML
  const regex = new RegExp(`id=["']${id}["']`, 'i');
  if (!regex.test(htmlContent)) {
    console.error(`  ❌ Missing HTML ID: #${id}`);
    failed = true;
  } else {
    console.log(`  ✔ Found HTML ID: #${id}`);
  }
}

console.log('\n🔍 Checking JavaScript contract references (Section 33)...');
for (const ref of REQUIRED_JS_REFERENCES) {
  if (!jsContent.includes(ref)) {
    console.error(`  ❌ Missing JS contract reference: ${ref}`);
    failed = true;
  } else {
    console.log(`  ✔ Found JS reference: ${ref}`);
  }
}

const cssPath = path.resolve(__dirname, '../public/styles.css');
if (!fs.existsSync(cssPath)) {
  console.error(`❌ Missing styles.css at ${cssPath}`);
  process.exit(1);
}
const cssContent = fs.readFileSync(cssPath, 'utf8');

const REQUIRED_CSS_VARIABLES = [
  '--bg-page',
  '--bg-card',
  '--bg-soft',
  '--ink',
  '--ink-body',
  '--ink-muted',
  '--line',
  '--line-strong',
  '--coral',
  '--pink',
  '--mint',
  '--butter',
  '--sky',
  '--ok',
  '--warn',
  '--err',
  '--info',
  '--focus',
  '--font-display',
  '--font-sans',
  '--font-mono',
  '--r-card',
  '--r-small',
  '--r-pill',
  '--bw',
  '--bw-thin',
  '--content',
  '--text-col',
  '--s1',
  '--s2',
  '--s3',
  '--s4',
  '--s5',
  '--s6',
  '--s7',
  '--s8',
  '--s9',
];

const REQUIRED_FONTS = [
  'instrument-serif.woff2',
  'inter.woff2',
  'jetbrains-mono.woff2',
];

const fontsDirPath = path.resolve(__dirname, '../public/assets/fonts');

console.log('\n🔍 Checking CSS Section 4 Visual Tokens...');
for (const variable of REQUIRED_CSS_VARIABLES) {
  if (!cssContent.includes(variable)) {
    console.error(`  ❌ Missing CSS Variable: ${variable}`);
    failed = true;
  } else {
    console.log(`  ✔ Found CSS Variable: ${variable}`);
  }
}

console.log('\n🔍 Checking Self-Hosted WOFF2 Fonts...');
for (const font of REQUIRED_FONTS) {
  const fontFile = path.join(fontsDirPath, font);
  if (!fs.existsSync(fontFile)) {
    console.error(`  ❌ Missing self-hosted font: ${font}`);
    failed = true;
  } else {
    const size = fs.statSync(fontFile).size;
    console.log(`  ✔ Found self-hosted font: ${font} (${size} bytes)`);
  }
}

if (failed) {
  console.error('\n❌ UI Contract validation failed!');
  process.exit(1);
} else {
  console.log('\n✅ All UI Contracts validated successfully!');
  process.exit(0);
}

