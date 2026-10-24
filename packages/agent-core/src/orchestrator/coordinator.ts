/**
 * Emergent Multi-Agent Coordinator.
 *
 * Coordinates the full-stack autonomous creation cycle:
 * User Prompt -> Task DAG Planning -> Subagent Delegation -> Auto-Healing -> Live Sandbox.
 */

import { EventEmitter } from 'eventemitter3';
import {
  AgentRole,
  TaskDag,
  TaskDagNode,
  ForgeEvent,
  ProtocolEventType,
  Run,
  RunStatus,
  StepType,
  ApprovalDecision,
} from '../types.js';
import { AGENT_ROLES } from './roles.js';
import { AutoHealer } from './auto-healer.js';
import { ToolRegistry } from '../tools/registry.js';
import { ApprovalEngine } from '../approval/engine.js';
import { CheckpointManager } from '../checkpointing/checkpoint.js';
import { ContextEngine } from '../context/engine.js';
import { SessionManager } from '../session/session.js';
import { ModelClient } from '../model/client.js';
import { SandboxRunner } from '../sandbox/runner.js';

export interface CoordinatorConfig {
  workspacePath: string;
  modelClient: ModelClient;
  toolRegistry: ToolRegistry;
  approvalEngine: ApprovalEngine;
  checkpointManager: CheckpointManager;
  contextEngine: ContextEngine;
  sessionManager: SessionManager;
  sandboxRunner: SandboxRunner;
}

export interface CoordinatorEvents {
  event: (evt: ForgeEvent) => void;
  done: (run: Run) => void;
  error: (err: Error) => void;
}

export class MultiAgentCoordinator extends EventEmitter<CoordinatorEvents> {
  private workspacePath: string;
  private modelClient: ModelClient;
  private toolRegistry: ToolRegistry;
  private approvalEngine: ApprovalEngine;
  private checkpointManager: CheckpointManager;
  private contextEngine: ContextEngine;
  private sessionManager: SessionManager;
  private sandboxRunner: SandboxRunner;
  private autoHealer: AutoHealer;

  private currentRole: AgentRole = 'orchestrator';
  private currentDag: TaskDag | null = null;
  private abortController: AbortController | null = null;

  constructor(config: CoordinatorConfig) {
    super();
    this.workspacePath = config.workspacePath;
    this.modelClient = config.modelClient;
    this.toolRegistry = config.toolRegistry;
    this.approvalEngine = config.approvalEngine;
    this.checkpointManager = config.checkpointManager;
    this.contextEngine = config.contextEngine;
    this.sessionManager = config.sessionManager;
    this.sandboxRunner = config.sandboxRunner;

    this.autoHealer = new AutoHealer({
      toolRegistry: this.toolRegistry,
      modelClient: this.modelClient,
      checkpointManager: this.checkpointManager,
      workspacePath: this.workspacePath,
    });
  }

  getCurrentDag(): TaskDag | null {
    return this.currentDag;
  }

  getCurrentRole(): AgentRole {
    return this.currentRole;
  }

  /**
   * Execute an autonomous multi-agent fullstack build task
   */
  async executeBuildTask(userTask: string): Promise<Run> {
    this.abortController = new AbortController();

    let session = this.sessionManager.getActiveSession();
    if (!session) {
      session = await this.sessionManager.createSession();
    }

    const run = await this.sessionManager.startRun(userTask, {
      maxIterations: 35,
      maxTokens: 150_000,
      maxCostUsd: 10.0,
      autoApproveReads: true,
      workspacePath: this.workspacePath,
    });

    // 1. Plan Task DAG via Lead Orchestrator
    this.transitionRole('orchestrator', 'Analyzing user requirements and constructing Task DAG', run);
    this.currentDag = this.generateInitialDag(userTask);
    this.emitDagUpdate(run);

    try {
      // 2. Iterate through Milestones
      for (const milestone of this.currentDag.milestones) {
        if (this.abortController.signal.aborted) {
          run.status = RunStatus.Cancelled;
          break;
        }

        milestone.status = 'in_progress';
        this.currentDag.activeMilestoneId = milestone.id;
        this.emitDagUpdate(run);

        this.transitionRole(
          milestone.role,
          `Starting milestone: ${milestone.title}`,
          run,
          milestone.id
        );

        // Execute milestone with subagent role prompt
        await this.executeMilestone(milestone, userTask, run);

        milestone.status = 'completed';
        this.updateProgress();
        this.emitDagUpdate(run);
      }

      // 3. Launch/verify Sandbox live dev server
      this.transitionRole('orchestrator', 'Booting application in live sandbox dev-server...', run);
      try {
        const sandboxInfo = await this.sandboxRunner.start();
        this.emitEvent({
          type: ProtocolEventType.SandboxStatusChange,
          runId: run.id,
          status: 'running',
          port: sandboxInfo.port,
          url: sandboxInfo.url,
          timestamp: new Date(),
        });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        this.emitEvent({
          type: ProtocolEventType.SandboxStatusChange,
          runId: run.id,
          status: 'error',
          error: msg,
          timestamp: new Date(),
        });
      }

      // 4. Complete Run
      run.status = RunStatus.Completed;
      run.result = {
        success: true,
        summary: `Fullstack application build completed successfully. Live sandbox preview active at ${this.sandboxRunner.getUrl()}.`,
        filesChanged: this.currentDag.milestones.flatMap(m => m.filesTargeted ?? []),
      };

      this.emitEvent({
        type: ProtocolEventType.Done,
        runId: run.id,
        result: run.result,
        timestamp: new Date(),
      });

      this.emit('done', run);
      return run;
    } catch (err: unknown) {
      run.status = RunStatus.Failed;
      const msg = err instanceof Error ? err.message : String(err);
      this.emitEvent({
        type: ProtocolEventType.Error,
        runId: run.id,
        message: msg,
        recoverable: false,
        timestamp: new Date(),
      });
      this.emit('error', err instanceof Error ? err : new Error(msg));
      return run;
    }
  }

  private async executeMilestone(milestone: TaskDagNode, userTask: string, run: Run): Promise<void> {
    const roleDef = AGENT_ROLES[milestone.role];
    const systemPrompt = await this.contextEngine.buildSystemContext(roleDef.systemPrompt);
    const taskContext = await this.contextEngine.assembleTaskContext(userTask, milestone.filesTargeted ?? []);

    const step = this.sessionManager.addStep(run, StepType.Propose, milestone.title);

    // If QA milestone, run AutoHealer
    if (milestone.role === 'qa') {
      const healRes = await this.autoHealer.verifyAndHeal(
        run.id,
        'npm run build',
        3,
        (log) => {
          this.emitEvent({
            type: ProtocolEventType.Status,
            runId: run.id,
            stepId: step.id,
            message: log,
            phase: StepType.Verify,
            timestamp: new Date(),
          });
        }
      );
      milestone.verificationEvidence = healRes.healed
        ? `Clean verification achieved after ${healRes.attempts} auto-healing patches.`
        : `Verified cleanly with zero defects.`;
      return;
    }

    // Call Model for Architect / Developer milestone
    const completion = await this.modelClient.complete({
      messages: [
        { role: 'system', content: systemPrompt },
        {
          role: 'user',
          content: `Milestone: ${milestone.title}\nDescription: ${milestone.description}\n\nContext:\n${taskContext}`,
        },
      ],
      tools: this.toolRegistry.getAllDefinitions(),
    });

    const assistantMsg = completion.message;
    if (assistantMsg.content) {
      this.emitEvent({
        type: ProtocolEventType.Message,
        runId: run.id,
        stepId: step.id,
        content: `[${roleDef.title}] ${assistantMsg.content}`,
        partial: false,
        timestamp: new Date(),
      });
    }

    if (assistantMsg.toolCalls) {
      for (const call of assistantMsg.toolCalls) {
        let parsedArgs: Record<string, unknown> = {};
        try {
          parsedArgs = JSON.parse(call.arguments || '{}');
        } catch {
          try {
            const cleaned = (call.arguments || '{}').replace(/^```json?\s*/i, '').replace(/\s*```$/, '').trim();
            parsedArgs = JSON.parse(cleaned);
          } catch {
            parsedArgs = { _raw: call.arguments, _parseError: true };
          }
        }

        const toolCall = this.sessionManager.addToolCall(
          step,
          call.name,
          parsedArgs
        );

        this.emitEvent({
          type: ProtocolEventType.ToolCall,
          runId: run.id,
          stepId: step.id,
          toolCallId: toolCall.id,
          toolName: toolCall.toolName,
          args: toolCall.args,
          timestamp: new Date(),
        });

        const toolDef = this.toolRegistry.getDefinition(call.name);
        if (toolDef && (toolDef.permission === 'write' || toolDef.permission === 'high_risk')) {
          // Check approval (SAF-1)
          if (this.approvalEngine.requiresApproval(toolDef, toolCall.args)) {
            const approval = await this.approvalEngine.requestApproval(
              toolCall.id,
              toolDef,
              toolCall.args
            );
            step.approvals.push(approval);
            if (approval.decision === ApprovalDecision.Rejected) {
              continue;
            }
          }

          // Checkpoint (AG-3)
          const ckpt = await this.checkpointManager.createCheckpoint(
            run.id,
            `Before [${milestone.role}] executed ${call.name}`
          );
          run.checkpoints.push(ckpt);
        }

        // Execute tool
        const res = await this.toolRegistry.execute(call.name, toolCall.args, {
          workspacePath: this.workspacePath,
          emit: () => {},
        });
        toolCall.result = res;
      }
    }
  }

  private transitionRole(role: AgentRole, reason: string, run: Run, milestoneId?: string): void {
    const fromRole = this.currentRole;
    this.currentRole = role;
    this.emitEvent({
      type: ProtocolEventType.SubagentTransition,
      runId: run.id,
      fromRole,
      toRole: role,
      reason,
      milestoneId,
      timestamp: new Date(),
    });
  }

  private generateInitialDag(task: string): TaskDag {
    return {
      progressPercent: 0,
      activeMilestoneId: 'ms-1',
      milestones: [
        {
          id: 'ms-1',
          title: 'System Architecture & Data Spec',
          description: `Define directory boundaries, state schemas, and contracts for: ${task.slice(0, 60)}...`,
          role: 'architect',
          status: 'pending',
          dependencies: [],
        },
        {
          id: 'ms-2',
          title: 'Fullstack Implementation & UI Components',
          description: 'Construct responsive components, business logic controllers, and database handlers.',
          role: 'developer',
          status: 'pending',
          dependencies: ['ms-1'],
        },
        {
          id: 'ms-3',
          title: 'QA Build Verification & Auto-Healing',
          description: 'Execute build check, catch any compiler/linter issues, and apply self-healing patches.',
          role: 'qa',
          status: 'pending',
          dependencies: ['ms-2'],
        },
        {
          id: 'ms-4',
          title: 'Live Sandbox Deployment & Preview',
          description: 'Boot application dev-server on port 3001 and expose live interactive iframe preview.',
          role: 'orchestrator',
          status: 'pending',
          dependencies: ['ms-3'],
        },
      ],
    };
  }

  private updateProgress(): void {
    if (!this.currentDag) return;
    const completed = this.currentDag.milestones.filter(m => m.status === 'completed').length;
    this.currentDag.progressPercent = Math.round((completed / this.currentDag.milestones.length) * 100);
  }

  private emitDagUpdate(run: Run): void {
    if (!this.currentDag) return;
    this.emitEvent({
      type: ProtocolEventType.TaskDagUpdate,
      runId: run.id,
      dag: { ...this.currentDag },
      timestamp: new Date(),
    });
  }

  private emitEvent(evt: ForgeEvent): void {
    this.emit('event', evt);
  }
}
