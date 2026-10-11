import { describe, it, expect, beforeEach } from 'vitest';
import * as path from 'node:path';
import * as fs from 'node:fs/promises';
import {
  ToolRegistry,
  ApprovalEngine,
  ApprovalDecision,
  classifyCommandRisk,
  CommandRisk,
  isPathWithinWorkspace,
  resolveSafePath,
  redactSecrets,
  TokenBudgeter,
  CodeChunker,
  ProjectRulesLoader,
  ContextEngine,
} from '../src/index.js';
import { registerCoreTools } from '../src/tools/index.js';

describe('Tool Registry and Core Tools', () => {
  let registry: ToolRegistry;

  beforeEach(() => {
    registry = new ToolRegistry();
    registerCoreTools(registry);
  });

  it('registers all core tools from PRD Appendix A', () => {
    const definitions = registry.getAllDefinitions();
    const names = definitions.map(d => d.name);

    expect(names).toContain('read_file');
    expect(names).toContain('edit_file');
    expect(names).toContain('create_file');
    expect(names).toContain('delete_file');
    expect(names).toContain('list_dir');
    expect(names).toContain('search');
    expect(names).toContain('run_command');
    expect(names).toContain('git_status');
    expect(names).toContain('git_diff');
    expect(names).toContain('ask_user');
  });

  it('enforces schema definitions and permissions', () => {
    const readFile = registry.getDefinition('read_file');
    expect(readFile).toBeDefined();
    expect(readFile?.permission).toBe('read');

    const editFile = registry.getDefinition('edit_file');
    expect(editFile).toBeDefined();
    expect(editFile?.permission).toBe('write');
  });
});

describe('Safety and Boundary Enforcement (SAF-3, SAF-4)', () => {
  const workspace = path.resolve(process.cwd());

  it('prevents directory traversal outside workspace boundary', () => {
    const safeResult = resolveSafePath('src/index.ts', workspace);
    expect(safeResult.safe).toBe(true);

    const unsafeResult = resolveSafePath('../../etc/passwd', workspace);
    expect(unsafeResult.safe).toBe(false);
    expect(unsafeResult.error).toContain('outside the workspace boundary');
  });

  it('redacts sensitive API keys and secrets', () => {
    const raw = 'Config: OPENAI_API_KEY=sk-abc1234567890123456789012345 and secret token';
    const result = redactSecrets(raw);
    expect(result.redacted).toBe(true);
    expect(result.text).not.toContain('sk-abc1234567890123456789012345');
    expect(result.text).toContain('[REDACTED');
  });
});

describe('Command Risk Classification (SAF-2)', () => {
  it('classifies read-only commands', () => {
    expect(classifyCommandRisk('git status')).toBe(CommandRisk.ReadOnly);
    expect(classifyCommandRisk('cat README.md')).toBe(CommandRisk.ReadOnly);
    expect(classifyCommandRisk('ls -la')).toBe(CommandRisk.ReadOnly);
  });

  it('classifies test and build commands', () => {
    expect(classifyCommandRisk('npm test')).toBe(CommandRisk.BuildTest);
    expect(classifyCommandRisk('pytest -v')).toBe(CommandRisk.BuildTest);
    expect(classifyCommandRisk('npm run build')).toBe(CommandRisk.BuildTest);
  });

  it('classifies destructive and admin commands', () => {
    expect(classifyCommandRisk('rm -rf /')).toBe(CommandRisk.Destructive);
    expect(classifyCommandRisk('git push --force origin main')).toBe(CommandRisk.Destructive);
  });
});

describe('Approval Engine (SAF-1)', () => {
  it('requires approval for write tools in copilot mode', () => {
    const engine = new ApprovalEngine({ mode: 'copilot' });
    const registry = new ToolRegistry();
    registerCoreTools(registry);

    const readFile = registry.getDefinition('read_file')!;
    const editFile = registry.getDefinition('edit_file')!;

    expect(engine.requiresApproval(readFile, { path: 'test.ts' })).toBe(false);
    expect(engine.requiresApproval(editFile, { path: 'test.ts', edits: [] })).toBe(true);
  });
});

describe('Context Engine and Project Rules (AG-5)', () => {
  it('chunks files correctly with line numbers', () => {
    const chunker = new CodeChunker({ maxChunkLines: 10, overlapLines: 2 });
    const content = Array.from({ length: 25 }, (_, i) => `line ${i + 1}`).join('\n');
    const chunks = chunker.chunkFile('test.ts', content);

    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks[0].startLine).toBe(1);
  });

  it('estimates token usage accurately', () => {
    const budgeter = new TokenBudgeter();
    const tokens = budgeter.estimateTokens('Hello world, this is a test string.');
    expect(tokens).toBeGreaterThan(0);
    expect(tokens).toBeLessThan(20);
  });
});
