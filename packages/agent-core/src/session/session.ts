/**
 * Session & Run Management (AG-2).
 *
 * Tracks session lifecycles, runs, steps, tool calls, and persistence to disk.
 * Allows interruptible and resumable sessions across CLI and IDE disconnects.
 */

import * as path from 'node:path';
import * as fs from 'node:fs/promises';
import { v4 as uuidv4 } from 'uuid';
import {
  Session,
  SessionId,
  Run,
  RunId,
  RunStatus,
  RunConfig,
  Step,
  StepId,
  StepType,
  ToolCall,
  ToolCallId,
  OrgId,
  UserId,
} from '../types.js';

export class SessionManager {
  private workspacePath: string;
  private sessionsDir: string;
  private fallbackSessionsDir: string;
  private activeSession: Session | null = null;

  constructor(workspacePath: string, storeDir?: string) {
    this.workspacePath = path.resolve(workspacePath);
    if (storeDir) {
      this.sessionsDir = path.join(this.workspacePath, storeDir);
      this.fallbackSessionsDir = path.join(this.workspacePath, storeDir);
    } else {
      this.sessionsDir = path.join(this.workspacePath, '.omega/sessions');
      this.fallbackSessionsDir = path.join(this.workspacePath, '.forge/sessions');
    }
  }

  /**
   * Create a new session
   */
  async createSession(options?: { userId?: UserId; orgId?: OrgId }): Promise<Session> {
    const session: Session = {
      id: uuidv4() as SessionId,
      userId: options?.userId,
      orgId: options?.orgId,
      workspacePath: this.workspacePath,
      runs: [],
      createdAt: new Date(),
      lastActiveAt: new Date(),
    };

    this.activeSession = session;
    await this.saveSession(session);
    return session;
  }

  /**
   * Start a new run within the active or specified session
   */
  async startRun(task: string, config: RunConfig, sessionId?: SessionId): Promise<Run> {
    const session = sessionId ? await this.loadSession(sessionId) : this.activeSession;
    if (!session) {
      throw new Error('No active session found to start run');
    }

    const run: Run = {
      id: uuidv4() as RunId,
      sessionId: session.id,
      task,
      status: RunStatus.Running,
      steps: [],
      checkpoints: [],
      config,
      startedAt: new Date(),
    };

    session.runs.push(run);
    session.lastActiveAt = new Date();
    await this.saveSession(session);
    return run;
  }

  /**
   * Create a new step in a run
   */
  addStep(run: Run, type: StepType, content = ''): Step {
    const step: Step = {
      id: uuidv4() as StepId,
      runId: run.id,
      index: run.steps.length,
      type,
      content,
      toolCalls: [],
      approvals: [],
      startedAt: new Date(),
    };

    run.steps.push(step);
    return step;
  }

  /**
   * Add a tool call to a step
   */
  addToolCall(
    step: Step,
    toolName: string,
    args: Record<string, unknown>
  ): ToolCall {
    const toolCall: ToolCall = {
      id: uuidv4() as ToolCallId,
      stepId: step.id,
      toolName,
      args,
      status: 'pending',
      startedAt: new Date(),
    };

    step.toolCalls.push(toolCall);
    return toolCall;
  }

  /**
   * Save session state to disk
   */
  async saveSession(session: Session): Promise<void> {
    await fs.mkdir(this.sessionsDir, { recursive: true });
    const filePath = path.join(this.sessionsDir, `${session.id}.json`);
    await fs.writeFile(filePath, JSON.stringify(session, null, 2), 'utf-8');
  }

  /**
   * Load session from disk
   */
  async loadSession(sessionId: SessionId): Promise<Session | null> {
    const primaryPath = path.join(this.sessionsDir, `${sessionId}.json`);
    const fallbackPath = path.join(this.fallbackSessionsDir, `${sessionId}.json`);
    try {
      let data: string;
      try {
        data = await fs.readFile(primaryPath, 'utf-8');
      } catch {
        data = await fs.readFile(fallbackPath, 'utf-8');
      }
      const session = JSON.parse(data) as Session;
      this.activeSession = session;
      return session;
    } catch {
      return null;
    }
  }

  getActiveSession(): Session | null {
    return this.activeSession;
  }
}
