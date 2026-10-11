/**
 * create_file tool — Create a new file with content.
 *
 * Permission: Write (approval required, checkpointed).
 * Maps to PRD Appendix A: create_file.
 */

import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import type { ToolHandler } from './registry.js';
import { CreateFileParams } from './schemas.js';
import { resolveSafePath } from '../safety/boundary.js';

export const createFileHandler: ToolHandler = async (args, context) => {
  const parsed = CreateFileParams.safeParse(args);
  if (!parsed.success) {
    return { success: false, output: '', error: `Invalid arguments: ${parsed.error.message}` };
  }

  const { path: filePath, content, overwrite } = parsed.data;
  const resolved = resolveSafePath(filePath, context.workspacePath);

  if (!resolved.safe) {
    return { success: false, output: '', error: resolved.error };
  }

  try {
    // Check if file exists
    try {
      await fs.access(resolved.path);
      if (!overwrite) {
        return {
          success: false,
          output: '',
          error: `File already exists: ${filePath}. Set overwrite=true to replace it.`,
        };
      }
    } catch {
      // File doesn't exist — good, we'll create it
    }

    // Ensure parent directories exist
    const dir = path.dirname(resolved.path);
    await fs.mkdir(dir, { recursive: true });

    // Write the file
    await fs.writeFile(resolved.path, content, 'utf-8');

    const lineCount = content.split('\n').length;
    return {
      success: true,
      output: `Created file: ${resolved.path} (${lineCount} lines, ${content.length} bytes)`,
      metadata: { lineCount, bytes: content.length },
    };
  } catch (err) {
    return { success: false, output: '', error: `Failed to create file: ${(err as Error).message}` };
  }
};
