/**
 * Agent Loop Engine (AG-1, AG-2, AG-3, AG-4, AG-5).
 *
 * Implements the core autonomous cycle:
 * Plan -> Gather -> Propose -> Approve -> Apply -> Verify -> Summarize
 *
 * Emits ForgeEvents over an event emitter for streaming to clients.
 */

import { EventEmitter } from 'eventemitter3';
import {
  Run,
  RunStatus,
  StepType,
  ProtocolEventType,
  ForgeEvent,
  ModelMessage,
  ToolCallResult,
  ApprovalDecision,
} from './types.js';
import { ToolRegistry, ToolExecutionContext } from './tools/registry.js';
import { ModelClient } from './model/client.js';
import { ApprovalEngine } from './approval/engine.js';
import { CheckpointManager } from './checkpointing/checkpoint.js';
import { ContextEngine } from './context/engine.js';
import { SessionManager } from './session/session.js';

export interface AgentLoopOptions {
  workspacePath: string;
  modelClient: ModelClient;
  toolRegistry: ToolRegistry;
  approvalEngine: ApprovalEngine;
  checkpointManager: CheckpointManager;
  contextEngine: ContextEngine;
  sessionManager: SessionManager;
}

export interface AgentLoopEvents {
  event: (evt: ForgeEvent) => void;
  done: (run: Run) => void;
  error: (err: Error) => void;
}

export class AgentLoop extends EventEmitter<AgentLoopEvents> {
  private workspacePath: string;
  private modelClient: ModelClient;
  private toolRegistry: ToolRegistry;
  private approvalEngine: ApprovalEngine;
  private checkpointManager: CheckpointManager;
  private contextEngine: ContextEngine;
  private sessionManager: SessionManager;
  private abortController: AbortController | null = null;

  constructor(options: AgentLoopOptions) {
    super();
    this.workspacePath = options.workspacePath;
    this.modelClient = options.modelClient;
    this.toolRegistry = options.toolRegistry;
    this.approvalEngine = options.approvalEngine;
    this.checkpointManager = options.checkpointManager;
    this.contextEngine = options.contextEngine;
    this.sessionManager = options.sessionManager;
  }

  /**
   * Run a task through the agent loop
   */
  async executeTask(
    task: string,
    focusedFiles: string[] = []
  ): Promise<Run> {
    this.abortController = new AbortController();

    // 1. Start a run in active session
    let session = this.sessionManager.getActiveSession();
    if (!session) {
      session = await this.sessionManager.createSession();
    }

    const run = await this.sessionManager.startRun(task, {
      maxIterations: 25,
      maxTokens: 120_000,
      maxCostUsd: 5.0,
      autoApproveReads: true,
      workspacePath: this.workspacePath,
    });

    this.emitEvent({
      type: ProtocolEventType.Status,
      runId: run.id,
      message: `Starting task: ${task}`,
      phase: StepType.Plan,
      timestamp: new Date(),
    });

    try {
      // 2. Prepare System Context (including AGENTS.md project rules)
      const baseSystemPrompt = `You are Omega, an elite AI software engineering agent.
Your mission is to understand repositories, plan carefully, implement clean changes, verify thoroughly with tests, and summarize results.
Always adhere to active project rules, write clean diffs, and inspect existing code before making changes.`;

      const systemPrompt = await this.contextEngine.buildSystemContext(baseSystemPrompt);
      const taskContext = await this.contextEngine.assembleTaskContext(task, focusedFiles);

      const conversation: ModelMessage[] = [
        { role: 'system', content: systemPrompt },
        {
          role: 'user',
          content: taskContext ? `${task}\n\nExisting Context:\n${taskContext}` : task,
        },
      ];

      let iteration = 0;
      const maxIterations = run.config.maxIterations;

      // 3. Execution Loop
      while (iteration < maxIterations) {
        if (this.abortController.signal.aborted) {
          run.status = RunStatus.Cancelled;
          break;
        }

        iteration++;

        // Call Model with available tool schemas
        const step = this.sessionManager.addStep(
          run,
          StepType.Propose,
          `Iteration ${iteration}`
        );

        const toolDefs = this.toolRegistry.getAllDefinitions();

        const completion = await this.modelClient.complete({
          messages: conversation,
          tools: toolDefs,
        });

        const assistantMsg = completion.message;
        conversation.push(assistantMsg);

        // If assistant has text content, stream message event
        if (assistantMsg.content) {
          this.emitEvent({
            type: ProtocolEventType.Message,
            runId: run.id,
            stepId: step.id,
            content: assistantMsg.content,
            partial: false,
            timestamp: new Date(),
          });
        }

        // If no tool calls requested, we are done
        if (!assistantMsg.toolCalls || assistantMsg.toolCalls.length === 0) {
          run.status = RunStatus.Completed;
          run.result = {
            success: true,
            summary: assistantMsg.content || 'Task completed successfully',
            filesChanged: [],
          };
          break;
        }

        // Handle tool calls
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
          if (!toolDef) {
            const toolResult: ToolCallResult = {
              success: false,
              output: '',
              error: `Tool "${call.name}" is not registered`,
            };
            toolCall.status = 'failed';
            toolCall.result = toolResult;

            conversation.push({
              role: 'tool',
              name: call.name,
              toolCallId: call.id,
              content: JSON.stringify(toolResult),
            });
            continue;
          }

          // Check approval (SAF-1)
          if (this.approvalEngine.requiresApproval(toolDef, toolCall.args)) {
            const approval = await this.approvalEngine.requestApproval(
              toolCall.id,
              toolDef,
              toolCall.args
            );
            step.approvals.push(approval);

            if (approval.decision === ApprovalDecision.Rejected) {
              const toolResult: ToolCallResult = {
                success: false,
                output: 'Tool execution rejected by policy or user approval',
                error: 'Approval rejected',
              };
              toolCall.status = 'failed';
              toolCall.result = toolResult;

              conversation.push({
                role: 'tool',
                name: call.name,
                toolCallId: call.id,
                content: JSON.stringify(toolResult),
              });
              continue;
            }
          }

          // If tool is a mutating write, checkpoint first (AG-3)
          if (toolDef.permission === 'write' || toolDef.permission === 'high_risk') {
            const ckpt = await this.checkpointManager.createCheckpoint(
              run.id,
              `Before executing ${call.name}`
            );
            run.checkpoints.push(ckpt);
          }

          // Execute tool with ToolExecutionContext
          toolCall.status = 'running';
          const execContext: ToolExecutionContext = {
            workspacePath: this.workspacePath,
            abortSignal: this.abortController.signal,
            emit: (evtName, data) => {
              this.emit('event', {
                type: ProtocolEventType.Status,
                runId: run.id,
                stepId: step.id,
                message: `[${toolCall.toolName}] ${evtName}: ${JSON.stringify(data)}`,
                phase: StepType.Apply,
                timestamp: new Date(),
              });
            },
          };

          const result = await this.toolRegistry.execute(call.name, toolCall.args, execContext);
          toolCall.status = result.success ? 'completed' : 'failed';
          toolCall.result = result;
          toolCall.completedAt = new Date();

          conversation.push({
            role: 'tool',
            name: call.name,
            toolCallId: call.id,
            content: result.output || result.error || '',
          });
        }

        await this.sessionManager.saveSession(session);
      }

      if (iteration >= maxIterations && run.status === RunStatus.Running) {
        run.status = RunStatus.Failed;
        run.result = {
          success: false,
          summary: `Exceeded maximum iteration limit (${maxIterations})`,
          filesChanged: [],
          error: 'Iteration limit exceeded',
        };
      }

      this.emitEvent({
        type: ProtocolEventType.Done,
        runId: run.id,
        result: run.result ?? {
          success: true,
          summary: 'Completed',
          filesChanged: [],
        },
        timestamp: new Date(),
      });

      this.emit('done', run);
      return run;
    } catch (err: unknown) {
      run.status = RunStatus.Failed;
      const errorMsg = err instanceof Error ? err.message : String(err);
      this.emitEvent({
        type: ProtocolEventType.Error,
        runId: run.id,
        message: errorMsg,
        recoverable: false,
        timestamp: new Date(),
      });
      this.emit('error', err instanceof Error ? err : new Error(errorMsg));
      return run;
    }
  }

  /**
   * Cancel currently running task
   */
  cancel(): void {
    if (this.abortController) {
      this.abortController.abort();
    }
  }

  private emitEvent(evt: ForgeEvent): void {
    this.emit('event', evt);
  }
}
