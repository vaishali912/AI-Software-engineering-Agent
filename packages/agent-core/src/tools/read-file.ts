/**
 * read_file tool — Read file contents with optional line range.
 *
 * Permission: Read (allowed inside workspace without approval).
 * Maps to PRD Appendix A: read_file.
 */

import * as fs from 'node:fs/promises';
import type { ToolHandler } from './registry.js';
import { ReadFileParams } from './schemas.js';
import { resolveSafePath } from '../safety/boundary.js';

export const readFileHandler: ToolHandler = async (args, context) => {
  const parsed = ReadFileParams.safeParse(args);
  if (!parsed.success) {
    return {
      success: false,
      output: '',
      error: `Invalid arguments: ${parsed.error.message}`,
    };
  }

  const { path: filePath, startLine, endLine } = parsed.data;
  const resolved = resolveSafePath(filePath, context.workspacePath);

  if (!resolved.safe) {
    return {
      success: false,
      output: '',
      error: resolved.error,
    };
  }

  try {
    const content = await fs.readFile(resolved.path, 'utf-8');
    const lines = content.split('\n');
    const totalLines = lines.length;

    // Apply line range if specified
    const start = Math.max(1, startLine ?? 1);
    const end = Math.min(totalLines, endLine ?? totalLines);
    const selectedLines = lines.slice(start - 1, end);

    // Format with line numbers
    const formatted = selectedLines
      .map((line, i) => `${start + i}: ${line}`)
      .join('\n');

    const output = [
      `File: ${resolved.path}`,
      `Lines: ${start}-${end} of ${totalLines}`,
      `---`,
      formatted,
    ].join('\n');

    return {
      success: true,
      output,
      metadata: { totalLines, startLine: start, endLine: end },
    };
  } catch (err) {
    const error = err as NodeJS.ErrnoException;
    if (error.code === 'ENOENT') {
      return { success: false, output: '', error: `File not found: ${filePath}` };
    }
    return { success: false, output: '', error: `Failed to read file: ${error.message}` };
  }
};
