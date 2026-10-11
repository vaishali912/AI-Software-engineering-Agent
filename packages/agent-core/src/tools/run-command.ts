/**
 * run_command tool — Execute shell commands in the workspace (GEN-3).
 *
 * Permission: BuildTest or HighRisk depending on command classification.
 * Maps to PRD Appendix A: run_command (test, lint, build) and
 * run_command (mutating, network, destructive).
 *
 * Implements SAF-2 command risk classification.
 */

import { spawn } from 'node:child_process';
import type { ToolHandler } from './registry.js';
import { RunCommandParams } from './schemas.js';
import { resolveSafePath } from '../safety/boundary.js';
import { classifyCommandRisk } from '../safety/risk-classifier.js';

export const runCommandHandler: ToolHandler = async (args, context) => {
  const parsed = RunCommandParams.safeParse(args);
  if (!parsed.success) {
    return { success: false, output: '', error: `Invalid arguments: ${parsed.error.message}` };
  }

  const { command, cwd, timeout } = parsed.data;

  // Resolve working directory
  const workDir = cwd
    ? resolveSafePath(cwd, context.workspacePath)
    : { safe: true as const, path: context.workspacePath, error: undefined };

  if (!workDir.safe) {
    return { success: false, output: '', error: workDir.error };
  }

  // Classify command risk (SAF-2)
  const riskLevel = classifyCommandRisk(command);

  return new Promise((resolve) => {
    const timeoutMs = timeout ?? 60_000;
    let stdout = '';
    let stderr = '';
    let killed = false;

    // Use shell to execute the command
    const isWindows = process.platform === 'win32';
    const shell = isWindows ? 'cmd.exe' : '/bin/sh';
    const shellArgs = isWindows ? ['/c', command] : ['-c', command];

    const proc = spawn(shell, shellArgs, {
      cwd: workDir.path,
      env: { ...process.env, FORCE_COLOR: '0' },
      stdio: ['pipe', 'pipe', 'pipe'],
      signal: context.abortSignal,
    });

    // Set timeout
    const timer = setTimeout(() => {
      killed = true;
      proc.kill('SIGTERM');
      setTimeout(() => proc.kill('SIGKILL'), 5_000);
    }, timeoutMs);

    proc.stdout?.on('data', (data: Buffer) => {
      stdout += data.toString();
      // Limit output size to prevent memory issues
      if (stdout.length > 500_000) {
        stdout = stdout.substring(0, 500_000) + '\n... (output truncated)';
        proc.kill('SIGTERM');
      }
    });

    proc.stderr?.on('data', (data: Buffer) => {
      stderr += data.toString();
      if (stderr.length > 200_000) {
        stderr = stderr.substring(0, 200_000) + '\n... (stderr truncated)';
      }
    });

    proc.on('close', (code) => {
      clearTimeout(timer);

      const output = [
        `Command: ${command}`,
        `Working directory: ${workDir.path}`,
        `Risk level: ${riskLevel}`,
        `Exit code: ${killed ? 'TIMEOUT' : code}`,
        '',
        stdout ? `--- stdout ---\n${stdout}` : '(no stdout)',
        stderr ? `\n--- stderr ---\n${stderr}` : '',
      ].join('\n');

      resolve({
        success: code === 0 && !killed,
        output,
        error: killed
          ? `Command timed out after ${timeoutMs}ms`
          : code !== 0
            ? `Command exited with code ${code}`
            : undefined,
        metadata: {
          exitCode: code,
          riskLevel,
          timedOut: killed,
        },
      });
    });

    proc.on('error', (err) => {
      clearTimeout(timer);
      resolve({
        success: false,
        output: '',
        error: `Failed to execute command: ${err.message}`,
      });
    });
  });
};
