/**
 * Git tools — git_status, git_diff, git_log.
 *
 * Permission: Read (allowed without approval).
 * Maps to PRD Appendix A: git_status, git_diff, git_log, git_blame.
 */

import { spawn } from 'node:child_process';
import type { ToolHandler } from './registry.js';
import { GitDiffParams, GitLogParams } from './schemas.js';

/** Execute a git command and return its output */
async function execGit(args: string[], cwd: string): Promise<{ success: boolean; output: string; error?: string }> {
  return new Promise((resolve) => {
    const proc = spawn('git', args, { cwd, stdio: ['pipe', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';

    proc.stdout.on('data', (data: Buffer) => { stdout += data.toString(); });
    proc.stderr.on('data', (data: Buffer) => { stderr += data.toString(); });

    proc.on('close', (code) => {
      if (code === 0) {
        resolve({ success: true, output: stdout.trim() });
      } else {
        resolve({
          success: false,
          output: stdout.trim(),
          error: stderr.trim() || `git exited with code ${code}`,
        });
      }
    });

    proc.on('error', (err) => {
      resolve({ success: false, output: '', error: `Failed to run git: ${err.message}` });
    });
  });
}

export const gitStatusHandler: ToolHandler = async (_args, context) => {
  const result = await execGit(['status', '--porcelain=v2', '--branch'], context.workspacePath);

  if (!result.success) {
    return { success: false, output: '', error: result.error };
  }

  // Also get a human-readable status
  const readable = await execGit(['status', '--short'], context.workspacePath);

  return {
    success: true,
    output: [
      'Git Status:',
      '---',
      readable.output || '(clean working tree)',
    ].join('\n'),
  };
};

export const gitDiffHandler: ToolHandler = async (args, context) => {
  const parsed = GitDiffParams.safeParse(args);
  if (!parsed.success) {
    return { success: false, output: '', error: `Invalid arguments: ${parsed.error.message}` };
  }

  const { staged, file } = parsed.data;
  const gitArgs = ['diff'];
  if (staged) gitArgs.push('--cached');
  gitArgs.push('--stat');
  if (file) gitArgs.push('--', file);

  // Get stat summary
  const stat = await execGit(gitArgs, context.workspacePath);

  // Get full diff
  const diffArgs = ['diff'];
  if (staged) diffArgs.push('--cached');
  if (file) diffArgs.push('--', file);
  const diff = await execGit(diffArgs, context.workspacePath);

  if (!diff.success) {
    return { success: false, output: '', error: diff.error };
  }

  const output = diff.output || '(no changes)';
  return {
    success: true,
    output: [
      staged ? 'Staged changes:' : 'Unstaged changes:',
      stat.output ? `\nSummary:\n${stat.output}` : '',
      '\n---\n',
      output.length > 100_000
        ? output.substring(0, 100_000) + '\n... (diff truncated)'
        : output,
    ].join(''),
  };
};

export const gitLogHandler: ToolHandler = async (args, context) => {
  const parsed = GitLogParams.safeParse(args);
  if (!parsed.success) {
    return { success: false, output: '', error: `Invalid arguments: ${parsed.error.message}` };
  }

  const { maxCount, file, oneline } = parsed.data;
  const gitArgs = ['log', `-${maxCount ?? 20}`];

  if (oneline) {
    gitArgs.push('--oneline', '--decorate');
  } else {
    gitArgs.push('--format=%H %an <%ae> %ai%n  %s%n');
  }

  if (file) gitArgs.push('--', file);

  const result = await execGit(gitArgs, context.workspacePath);

  if (!result.success) {
    return { success: false, output: '', error: result.error };
  }

  return {
    success: true,
    output: result.output || '(no commits)',
  };
};
