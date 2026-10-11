#!/usr/bin/env node

/**
 * Forge CLI — AI Software Engineering Agent Entrypoint.
 */

import { Command } from 'commander';
import { executeRunCommand } from './commands/run.js';
import { executeUndoCommand } from './commands/undo.js';

const program = new Command();

program
  .name('forge')
  .description('Forge — Enterprise AI Software Engineering Agent')
  .version('0.1.0');

program
  .command('run')
  .description('Run an engineering task against the current repository')
  .argument('<task...>', 'Task description or bug report')
  .option('-w, --workspace <path>', 'Workspace directory (default: current directory)')
  .option('-f, --files <files...>', 'Focus files for context')
  .action(async (taskParts: string[], options: { workspace?: string; files?: string[] }) => {
    const task = taskParts.join(' ');
    await executeRunCommand(task, options);
  });

program
  .command('undo')
  .description('Revert workspace to the last checkpoint taken before mutating actions')
  .option('-w, --workspace <path>', 'Workspace directory')
  .option('-c, --checkpoint <id>', 'Specific checkpoint ID to restore')
  .action(async (options: { workspace?: string; checkpoint?: string }) => {
    await executeUndoCommand({ workspace: options.workspace, checkpointId: options.checkpoint });
  });

program
  .command('live')
  .alias('serve')
  .description('Launch the live agent server and interactive web dashboard')
  .option('-p, --port <port>', 'Server port (default: 3000)', (v) => parseInt(v, 10), 3000)
  .option('-w, --workspace <path>', 'Workspace directory (default: current directory)')
  .action(async (options: { port?: number; workspace?: string }) => {
    const { executeServeCommand } = await import('./commands/serve.js');
    await executeServeCommand(options);
  });

program.parseAsync(process.argv).catch((err) => {
  console.error('\x1b[31mFatal error:\x1b[0m', err);
  process.exit(1);
});
