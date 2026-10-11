/**
 * Tools barrel — registers all core tools with the registry.
 */

export { ToolRegistry } from './registry.js';
export type { ToolHandler, ToolExecutionContext } from './registry.js';
export { CORE_TOOLS, getToolDefinition } from './schemas.js';
export * from './schemas.js';

import { ToolRegistry } from './registry.js';
import { CORE_TOOLS } from './schemas.js';
import { readFileHandler } from './read-file.js';
import { listDirHandler } from './list-dir.js';
import { searchHandler } from './search.js';
import { editFileHandler } from './edit-file.js';
import { createFileHandler } from './create-file.js';
import { deleteFileHandler } from './delete-file.js';
import { runCommandHandler } from './run-command.js';
import { gitStatusHandler, gitDiffHandler, gitLogHandler } from './git.js';
import { askUserHandler } from './ask-user.js';

/** Tool name to handler mapping */
const TOOL_HANDLERS: Record<string, (args: Record<string, unknown>, context: import('./registry.js').ToolExecutionContext) => Promise<import('../types.js').ToolCallResult>> = {
  read_file: readFileHandler,
  list_dir: listDirHandler,
  search: searchHandler,
  edit_file: editFileHandler,
  create_file: createFileHandler,
  delete_file: deleteFileHandler,
  run_command: runCommandHandler,
  git_status: gitStatusHandler,
  git_diff: gitDiffHandler,
  git_log: gitLogHandler,
  ask_user: askUserHandler,
};

/**
 * Register all core tools into an existing ToolRegistry.
 */
export function registerCoreTools(registry: ToolRegistry): void {
  for (const definition of CORE_TOOLS) {
    const handler = TOOL_HANDLERS[definition.name];
    if (handler) {
      registry.register(definition, handler);
    }
  }
}

/**
 * Create a new ToolRegistry with all core tools registered.
 *
 * This is the main entry point for getting a fully configured
 * tool registry ready for the agent loop.
 */
export function createToolRegistry(): ToolRegistry {
  const registry = new ToolRegistry();
  registerCoreTools(registry);
  return registry;
}
