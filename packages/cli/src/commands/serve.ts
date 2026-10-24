/**
 * Serve Command — Starts the live HTTP/SSE server and web dashboard.
 */

import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LiveServer } from '@forge/agent-core';
import { registerCoreTools } from '@forge/agent-core';

export async function executeServeCommand(options: {
  port?: number;
  workspace?: string;
}): Promise<void> {
  const workspacePath = options.workspace ? path.resolve(options.workspace) : process.cwd();
  const port = options.port ?? 3000;

  // Resolve dashboard static directory
  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  // Look in packages/dashboard/public
  const staticDir = path.resolve(currentDir, '../../../dashboard/public');

  console.log(`\x1b[1m\x1b[34mOmega AI Engineering Agent\x1b[0m v0.1.0`);
  console.log(`Workspace: \x1b[36m${workspacePath}\x1b[0m`);
  console.log(`Static Dashboard: \x1b[36m${staticDir}\x1b[0m\n`);

  const server = new LiveServer({
    port,
    workspacePath,
    staticDir,
  });

  // Register all core tools (read, write, search, run_command, git, ask_user)
  registerCoreTools(server.getToolRegistry());

  const boundPort = await server.start();

  console.log(`\x1b[32m✔ Omega Live Server & Web Dashboard is online!\x1b[0m`);
  console.log(`  ➜ Local Web Dashboard: \x1b[1m\x1b[36mhttp://localhost:${boundPort}\x1b[0m`);
  console.log(`  ➜ REST & SSE API:      \x1b[36mhttp://localhost:${boundPort}/api/status\x1b[0m`);
  console.log(`\nPress Ctrl+C to stop the live server.\n`);
}
