/**
 * delete_file tool — Delete a file from the workspace.
 *
 * Permission: Write (approval required, checkpointed).
 * Maps to PRD Appendix A: delete_file.
 */

import * as fs from 'node:fs/promises';
import type { ToolHandler } from './registry.js';
import { DeleteFileParams } from './schemas.js';
import { resolveSafePath } from '../safety/boundary.js';

export const deleteFileHandler: ToolHandler = async (args, context) => {
  const parsed = DeleteFileParams.safeParse(args);
  if (!parsed.success) {
    return { success: false, output: '', error: `Invalid arguments: ${parsed.error.message}` };
  }

  const { path: filePath } = parsed.data;
  const resolved = resolveSafePath(filePath, context.workspacePath);

  if (!resolved.safe) {
    return { success: false, output: '', error: resolved.error };
  }

  try {
    // Verify file exists
    const stat = await fs.stat(resolved.path);
    if (stat.isDirectory()) {
      return { success: false, output: '', error: `Cannot delete directory with this tool: ${filePath}` };
    }

    await fs.unlink(resolved.path);
    return { success: true, output: `Deleted file: ${resolved.path}` };
  } catch (err) {
    const error = err as NodeJS.ErrnoException;
    if (error.code === 'ENOENT') {
      return { success: false, output: '', error: `File not found: ${filePath}` };
    }
    return { success: false, output: '', error: `Failed to delete file: ${error.message}` };
  }
};
