/**
 * list_dir tool — List directory contents.
 *
 * Permission: Read (allowed inside workspace without approval).
 * Maps to PRD Appendix A: list_dir.
 */

import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import type { ToolHandler } from './registry.js';
import { ListDirParams } from './schemas.js';
import { resolveSafePath } from '../safety/boundary.js';

async function listDirectory(
  dirPath: string,
  recursive: boolean,
  maxDepth: number,
  currentDepth: number = 0,
  prefix: string = '',
): Promise<string[]> {
  const entries = await fs.readdir(dirPath, { withFileTypes: true });
  const lines: string[] = [];

  // Sort: directories first, then files, alphabetical within each group
  const sorted = entries.sort((a, b) => {
    if (a.isDirectory() && !b.isDirectory()) return -1;
    if (!a.isDirectory() && b.isDirectory()) return 1;
    return a.name.localeCompare(b.name);
  });

  for (const entry of sorted) {
    const isDir = entry.isDirectory();
    const icon = isDir ? '📁' : '📄';
    let info = '';

    if (!isDir) {
      try {
        const stat = await fs.stat(path.join(dirPath, entry.name));
        info = ` (${formatBytes(stat.size)})`;
      } catch {
        // Skip stat errors
      }
    }

    lines.push(`${prefix}${icon} ${entry.name}${isDir ? '/' : ''}${info}`);

    if (isDir && recursive && currentDepth < maxDepth) {
      try {
        const childLines = await listDirectory(
          path.join(dirPath, entry.name),
          recursive,
          maxDepth,
          currentDepth + 1,
          prefix + '  ',
        );
        lines.push(...childLines);
      } catch {
        lines.push(`${prefix}  ⚠️ (permission denied)`);
      }
    }
  }

  return lines;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const listDirHandler: ToolHandler = async (args, context) => {
  const parsed = ListDirParams.safeParse(args);
  if (!parsed.success) {
    return {
      success: false,
      output: '',
      error: `Invalid arguments: ${parsed.error.message}`,
    };
  }

  const { path: dirPath, recursive, maxDepth } = parsed.data;
  const resolved = resolveSafePath(dirPath, context.workspacePath);

  if (!resolved.safe) {
    return { success: false, output: '', error: resolved.error };
  }

  try {
    const stat = await fs.stat(resolved.path);
    if (!stat.isDirectory()) {
      return { success: false, output: '', error: `Not a directory: ${dirPath}` };
    }

    const lines = await listDirectory(resolved.path, recursive ?? false, maxDepth ?? 3);
    const output = [
      `Directory: ${resolved.path}`,
      `---`,
      ...lines,
    ].join('\n');

    return { success: true, output };
  } catch (err) {
    const error = err as NodeJS.ErrnoException;
    if (error.code === 'ENOENT') {
      return { success: false, output: '', error: `Directory not found: ${dirPath}` };
    }
    return { success: false, output: '', error: `Failed to list directory: ${error.message}` };
  }
};
