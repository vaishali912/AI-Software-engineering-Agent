/**
 * edit_file tool — Apply search-and-replace edits to a file (GEN-4).
 *
 * Permission: Write (approval required, checkpointed).
 * Implements structured search/replace with automatic retry.
 * Maps to PRD: edit_file in Appendix A, GEN-4 reliable edit application.
 */

import * as fs from 'node:fs/promises';
import type { ToolHandler } from './registry.js';
import { EditFileParams } from './schemas.js';
import { resolveSafePath } from '../safety/boundary.js';

export const editFileHandler: ToolHandler = async (args, context) => {
  const parsed = EditFileParams.safeParse(args);
  if (!parsed.success) {
    return { success: false, output: '', error: `Invalid arguments: ${parsed.error.message}` };
  }

  const { path: filePath, edits } = parsed.data;
  const resolved = resolveSafePath(filePath, context.workspacePath);

  if (!resolved.safe) {
    return { success: false, output: '', error: resolved.error };
  }

  try {
    let content = await fs.readFile(resolved.path, 'utf-8');
    const appliedEdits: string[] = [];
    const failedEdits: string[] = [];

    for (let i = 0; i < edits.length; i++) {
      const edit = edits[i];

      if (!content.includes(edit.oldText)) {
        // Try with normalized line endings as fallback
        const normalizedOld = edit.oldText.replace(/\r\n/g, '\n');
        const normalizedContent = content.replace(/\r\n/g, '\n');

        if (normalizedContent.includes(normalizedOld)) {
          content = content.replace(/\r\n/g, '\n');
          content = content.replace(normalizedOld, edit.newText);
          appliedEdits.push(`Edit ${i + 1}: Applied (after line-ending normalization)`);
        } else {
          failedEdits.push(
            `Edit ${i + 1}: Could not find the specified text. ` +
            `First 50 chars of search text: "${edit.oldText.substring(0, 50)}..."`,
          );
        }
      } else {
        content = content.replace(edit.oldText, edit.newText);
        appliedEdits.push(`Edit ${i + 1}: Applied successfully`);
      }
    }

    if (failedEdits.length > 0 && appliedEdits.length === 0) {
      return {
        success: false,
        output: failedEdits.join('\n'),
        error: `No edits could be applied. ${failedEdits.length} edit(s) failed.`,
      };
    }

    // Write the modified content
    await fs.writeFile(resolved.path, content, 'utf-8');

    const output = [
      `File: ${resolved.path}`,
      `Applied: ${appliedEdits.length}/${edits.length} edits`,
      '',
      ...appliedEdits,
      ...(failedEdits.length > 0 ? ['', 'Failed edits:', ...failedEdits] : []),
    ].join('\n');

    return {
      success: failedEdits.length === 0,
      output,
      metadata: {
        applied: appliedEdits.length,
        failed: failedEdits.length,
        total: edits.length,
      },
    };
  } catch (err) {
    const error = err as NodeJS.ErrnoException;
    if (error.code === 'ENOENT') {
      return { success: false, output: '', error: `File not found: ${filePath}` };
    }
    return { success: false, output: '', error: `Failed to edit file: ${error.message}` };
  }
};
