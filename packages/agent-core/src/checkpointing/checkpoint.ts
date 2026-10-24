/**
 * Shadow Git Checkpointing Engine (AG-3).
 *
 * Checkpoints workspace state before every mutating write tool.
 * Enables zero-risk undo and diff review via shadow git or stash refs.
 */

import { exec } from 'node:child_process';
import { promisify } from 'node:util';
import * as path from 'node:path';
import * as fs from 'node:fs/promises';
import * as fsSync from 'node:fs';
import { v4 as uuidv4 } from 'uuid';
import { Checkpoint, CheckpointId, RunId } from '../types.js';

const execAsync = promisify(exec);

export interface CheckpointManagerConfig {
  workspacePath: string;
  shadowDirName?: string;
}

export class CheckpointManager {
  private workspacePath: string;
  private shadowDir: string;
  private checkpoints: Map<RunId, Checkpoint[]> = new Map();
  private initialized = false;

  constructor(config: CheckpointManagerConfig) {
    this.workspacePath = path.resolve(config.workspacePath);
    if (config.shadowDirName) {
      this.shadowDir = path.join(this.workspacePath, config.shadowDirName);
    } else {
      const omegaDir = path.join(this.workspacePath, '.omega-shadow-git');
      const forgeDir = path.join(this.workspacePath, '.forge-shadow-git');
      if (fsSync.existsSync(omegaDir)) {
        this.shadowDir = omegaDir;
      } else if (fsSync.existsSync(forgeDir)) {
        this.shadowDir = forgeDir;
      } else {
        this.shadowDir = omegaDir;
      }
    }
  }

  /**
   * Initialize shadow git repository for workspace snapshots
   */
  async initialize(): Promise<void> {
    if (this.initialized) return;

    try {
      await fs.mkdir(this.shadowDir, { recursive: true });

      // Check if git is initialized inside shadow repo
      const gitDir = path.join(this.shadowDir, '.git');
      try {
        await fs.access(gitDir);
      } catch {
        // Initialize shadow git with custom work-tree pointing to workspace
        await this.runGit(`init --initial-branch=main`);
        await this.runGit(`config user.name "Omega Agent"`);
        await this.runGit(`config user.email "agent@omega.local"`);
      }

      // Ensure .omegaignore and .forgeignore patterns are excluded
      try {
        const infoExclude = path.join(this.shadowDir, '.git', 'info', 'exclude');
        let extraExcludes = '';
        const omegaIgnore = path.join(this.workspacePath, '.omegaignore');
        const forgeIgnore = path.join(this.workspacePath, '.forgeignore');
        if (fsSync.existsSync(omegaIgnore)) {
          extraExcludes += '\n' + fsSync.readFileSync(omegaIgnore, 'utf8');
        }
        if (fsSync.existsSync(forgeIgnore)) {
          extraExcludes += '\n' + fsSync.readFileSync(forgeIgnore, 'utf8');
        }
        if (extraExcludes) {
          await fs.appendFile(infoExclude, extraExcludes, 'utf8');
        }
      } catch {
        // Best-effort exclude sync
      }

      this.initialized = true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new Error(`Failed to initialize CheckpointManager: ${msg}`);
    }
  }

  /**
   * Take a checkpoint before applying mutations (AG-3)
   */
  async createCheckpoint(runId: RunId, description: string): Promise<Checkpoint> {
    await this.initialize();

    const checkpointId = uuidv4() as CheckpointId;
    const timestamp = new Date();

    try {
      // Stage current workspace state into shadow git
      await this.runGit(`add -A`);

      // Check if there are changes to commit
      const status = await this.runGit(`status --porcelain`);
      const commitMsg = `checkpoint: [${runId}] ${description} (${checkpointId})`;

      let commitRef = 'HEAD';
      if (status.trim().length > 0) {
        await this.runGit(`commit -m "${commitMsg.replace(/"/g, '\\"')}" --allow-empty`);
        const rev = await this.runGit(`rev-parse HEAD`);
        commitRef = rev.trim();
      } else {
        // Create an empty commit or tag if clean to mark this checkpoint
        await this.runGit(`commit --allow-empty -m "${commitMsg.replace(/"/g, '\\"')}"`);
        const rev = await this.runGit(`rev-parse HEAD`);
        commitRef = rev.trim();
      }

      // Tag the commit with the checkpoint ID
      const tagName = `ckpt-${checkpointId.slice(0, 8)}`;
      await this.runGit(`tag -f "${tagName}" "${commitRef}"`);

      const checkpoint: Checkpoint = {
        id: checkpointId,
        runId,
        gitRef: tagName,
        description,
        createdAt: timestamp,
      };

      const runCheckpoints = this.checkpoints.get(runId) ?? [];
      runCheckpoints.push(checkpoint);
      this.checkpoints.set(runId, runCheckpoints);

      return checkpoint;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new Error(`Failed to create checkpoint: ${msg}`);
    }
  }

  /**
   * Restore workspace state back to a previous checkpoint (Undo)
   */
  async restoreCheckpoint(checkpoint: Checkpoint): Promise<void> {
    await this.initialize();

    try {
      // Checkout the checkpoint tag and force sync working tree
      await this.runGit(`checkout -f "${checkpoint.gitRef}"`);
      await this.runGit(`clean -fd`);
    } catch (err: unknown) {
      // Compatibility fallback: try alt prefix (ckpt- vs omega-ckpt- vs forge-ckpt-)
      const altRef = checkpoint.gitRef.startsWith('forge-')
        ? checkpoint.gitRef.replace('forge-', 'omega-')
        : checkpoint.gitRef.startsWith('omega-')
        ? checkpoint.gitRef.replace('omega-', 'forge-')
        : checkpoint.gitRef;
      try {
        if (altRef !== checkpoint.gitRef) {
          await this.runGit(`checkout -f "${altRef}"`);
          await this.runGit(`clean -fd`);
          return;
        }
      } catch {
        // Fall through to throw original error
      }
      const msg = err instanceof Error ? err.message : String(err);
      throw new Error(`Failed to restore checkpoint ${checkpoint.id}: ${msg}`);
    }
  }

  /**
   * Retrieve all checkpoints for a given run
   */
  getCheckpoints(runId: RunId): Checkpoint[] {
    return [...(this.checkpoints.get(runId) ?? [])];
  }

  /**
   * Get diff between two checkpoints or from a checkpoint to current state
   */
  async getDiff(fromCheckpoint: Checkpoint, toCheckpoint?: Checkpoint): Promise<string> {
    await this.initialize();

    const targetRef = toCheckpoint ? toCheckpoint.gitRef : 'HEAD';
    const output = await this.runGit(`diff "${fromCheckpoint.gitRef}" "${targetRef}"`);
    return output;
  }

  /**
   * Run git command pointing to shadow repo and workspace work-tree
   */
  private async runGit(args: string): Promise<string> {
    const gitDir = path.join(this.shadowDir, '.git');
    const cmd = `git --git-dir="${gitDir}" --work-tree="${this.workspacePath}" ${args}`;
    const { stdout } = await execAsync(cmd, {
      cwd: this.workspacePath,
      maxBuffer: 10 * 1024 * 1024,
    });
    return stdout;
  }
}
