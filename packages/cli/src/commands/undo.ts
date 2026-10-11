/**
 * Undo Command (AG-3).
 *
 * Restores workspace to a previous checkpoint.
 */

import { CheckpointManager, SessionManager } from '@forge/agent-core';

export async function executeUndoCommand(
  options: { workspace?: string; checkpointId?: string }
): Promise<void> {
  const workspacePath = options.workspace || process.cwd();
  const sessionManager = new SessionManager(workspacePath);
  const checkpointManager = new CheckpointManager({ workspacePath });

  const session = sessionManager.getActiveSession();
  if (!session || session.runs.length === 0) {
    console.log('\x1b[33mNo active session or previous runs found to undo.\x1b[0m');
    return;
  }

  const lastRun = session.runs[session.runs.length - 1];
  const checkpoints = checkpointManager.getCheckpoints(lastRun.id);

  if (checkpoints.length === 0) {
    console.log('\x1b[33mNo checkpoints recorded for the last run.\x1b[0m');
    return;
  }

  const targetCheckpoint = options.checkpointId
    ? checkpoints.find(c => c.id === options.checkpointId)
    : checkpoints[checkpoints.length - 1];

  if (!targetCheckpoint) {
    console.error(`\x1b[31mCheckpoint not found: ${options.checkpointId}\x1b[0m`);
    return;
  }

  console.log(`Restoring workspace to checkpoint: ${targetCheckpoint.description} (${targetCheckpoint.id})...`);
  await checkpointManager.restoreCheckpoint(targetCheckpoint);
  console.log('\x1b[32m✔ Workspace restored successfully.\x1b[0m');
}
