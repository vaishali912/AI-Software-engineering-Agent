/**
 * Approval Engine (SAF-1, SAF-2).
 *
 * Every write and shell command needs approval in copilot mode.
 * Reads inside the workspace are allowed automatically.
 *
 * The approval engine:
 * 1. Checks tool permission class against policy
 * 2. Remembers approved command patterns (if policy allows)
 * 3. Emits approval_request events for the client UI
 * 4. Blocks execution until a decision is received
 *
 * Design: autonomy is a policy setting, so this can be configured
 * per-team without a rewrite (PRD §2).
 */

import { EventEmitter } from 'eventemitter3';
import {
  ToolPermission,
  DefaultPolicy,
  ApprovalDecision,
  CommandRisk,
} from '../types.js';
import type { ToolDefinition, Approval, ToolCallId } from '../types.js';
import { classifyCommandRisk, requiresAlwaysApproval } from '../safety/risk-classifier.js';
import { v4 as uuid } from 'uuid';

/** Approval policy configuration */
export interface ApprovalPolicy {
  /** Base autonomy level */
  mode: 'copilot' | 'semi_auto' | 'auto';
  /** Override policies for specific tools */
  toolOverrides?: Record<string, DefaultPolicy>;
  /** Patterns that have been pre-approved (remembered) */
  rememberedPatterns?: Set<string>;
  /** Commands that are always blocked by admin */
  blockedCommands?: RegExp[];
  /** Whether to allow remembering command patterns */
  allowRemember?: boolean;
}

/** Approval request emitted to the client */
export interface ApprovalRequest {
  id: string;
  toolCallId: ToolCallId;
  toolName: string;
  toolPermission: ToolPermission;
  args: Record<string, unknown>;
  description: string;
  riskLevel?: CommandRisk;
  /** Resolves the pending approval */
  resolve: (decision: ApprovalDecision) => void;
}

/** Events emitted by the approval engine */
export interface ApprovalEngineEvents {
  'approval:request': (request: ApprovalRequest) => void;
  'approval:decided': (approval: Approval) => void;
  'approval:auto': (toolName: string, reason: string) => void;
}

/**
 * The approval engine that gates tool execution.
 *
 * In copilot mode (default), writes and commands require human approval.
 * Read tools are auto-approved within the workspace.
 */
export class ApprovalEngine extends EventEmitter<ApprovalEngineEvents> {
  private policy: ApprovalPolicy;
  private rememberedPatterns: Set<string>;
  private approvalHistory: Approval[] = [];

  constructor(policy?: Partial<ApprovalPolicy>) {
    super();
    this.policy = {
      mode: 'copilot',
      allowRemember: true,
      ...policy,
    };
    this.rememberedPatterns = this.policy.rememberedPatterns ?? new Set();
  }

  /**
   * Check if a tool call requires approval.
   *
   * @returns true if approval is needed, false if auto-approved
   */
  requiresApproval(tool: ToolDefinition, args: Record<string, unknown>): boolean {
    // In auto mode, nothing requires approval (future feature)
    if (this.policy.mode === 'auto') return false;

    // Check tool-specific overrides
    const overridePolicy = this.policy.toolOverrides?.[tool.name];
    const effectivePolicy = overridePolicy ?? tool.defaultPolicy;

    switch (effectivePolicy) {
      case DefaultPolicy.Allowed:
        return false;

      case DefaultPolicy.AlwaysPrompt:
        return true;

      case DefaultPolicy.ApprovalRequired:
        // Check if the pattern has been remembered
        if (this.isPatternRemembered(tool.name, args)) {
          this.emit('approval:auto', tool.name, 'Remembered pattern');
          return false;
        }
        return true;

      case DefaultPolicy.AdminBlockable:
        return true;

      default:
        return true;
    }
  }

  /**
   * Request approval for a tool call.
   *
   * Emits an approval_request event and returns a Promise that
   * resolves when the user makes a decision.
   */
  async requestApproval(
    toolCallId: ToolCallId,
    tool: ToolDefinition,
    args: Record<string, unknown>,
  ): Promise<Approval> {
    // Check if command is admin-blocked
    if (tool.name === 'run_command' && args.command) {
      const command = String(args.command);
      if (this.isAdminBlocked(command)) {
        const approval: Approval = {
          id: uuid(),
          toolCallId,
          decision: ApprovalDecision.Rejected,
          decidedAt: new Date(),
        };
        this.approvalHistory.push(approval);
        return approval;
      }
    }

    // Build description for the approval UI
    const description = this.buildDescription(tool, args);
    const riskLevel = tool.name === 'run_command' && args.command
      ? classifyCommandRisk(String(args.command))
      : undefined;

    return new Promise<Approval>((resolve) => {
      const request: ApprovalRequest = {
        id: uuid(),
        toolCallId,
        toolName: tool.name,
        toolPermission: tool.permission,
        args,
        description,
        riskLevel,
        resolve: (decision: ApprovalDecision) => {
          const approval: Approval = {
            id: request.id,
            toolCallId,
            decision,
            decidedAt: new Date(),
          };

          // Remember the pattern if approved_all
          if (decision === ApprovalDecision.ApprovedAll && this.policy.allowRemember) {
            this.rememberPattern(tool.name, args);
          }

          this.approvalHistory.push(approval);
          this.emit('approval:decided', approval);
          resolve(approval);
        },
      };

      this.emit('approval:request', request);
    });
  }

  /** Get the approval history */
  getHistory(): Approval[] {
    return [...this.approvalHistory];
  }

  /** Update the approval policy */
  updatePolicy(policy: Partial<ApprovalPolicy>): void {
    this.policy = { ...this.policy, ...policy };
  }

  // ── Private Helpers ──────────────────────────────────────────────────────

  private buildDescription(tool: ToolDefinition, args: Record<string, unknown>): string {
    switch (tool.name) {
      case 'edit_file':
        return `Edit file: ${args.path}`;
      case 'create_file':
        return `Create file: ${args.path}`;
      case 'delete_file':
        return `Delete file: ${args.path}`;
      case 'run_command':
        return `Run command: ${args.command}`;
      case 'fetch_url':
        return `Fetch URL: ${args.url}`;
      default:
        return `${tool.name}(${JSON.stringify(args).substring(0, 100)})`;
    }
  }

  private isPatternRemembered(toolName: string, args: Record<string, unknown>): boolean {
    if (toolName === 'run_command' && args.command) {
      // Don't remember destructive commands
      if (requiresAlwaysApproval(String(args.command))) return false;
      // Check command pattern (e.g., "npm test" remembers the "npm test" pattern)
      const pattern = this.extractCommandPattern(String(args.command));
      return this.rememberedPatterns.has(`${toolName}:${pattern}`);
    }
    return this.rememberedPatterns.has(`${toolName}:${args.path ?? '*'}`);
  }

  private rememberPattern(toolName: string, args: Record<string, unknown>): void {
    if (toolName === 'run_command' && args.command) {
      const pattern = this.extractCommandPattern(String(args.command));
      this.rememberedPatterns.add(`${toolName}:${pattern}`);
    } else {
      this.rememberedPatterns.add(`${toolName}:${args.path ?? '*'}`);
    }
  }

  /** Extract a generalizable pattern from a command */
  private extractCommandPattern(command: string): string {
    // Extract the base command (e.g., "npm test" from "npm test -- --coverage")
    const parts = command.trim().split(/\s+/);
    if (parts.length >= 2) {
      return `${parts[0]} ${parts[1]}`;
    }
    return parts[0];
  }

  private isAdminBlocked(command: string): boolean {
    return this.policy.blockedCommands?.some(pattern => pattern.test(command)) ?? false;
  }
}
