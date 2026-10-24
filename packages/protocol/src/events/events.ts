/**
 * Strongly Typed Event Envelopes for SSE, WebSockets, and UI Clients.
 *
 * Requirements:
 * - Section 25: Typed event stream (task.created, plan.proposed, approval.requested, etc.)
 * - FX-5, FX-16: Low-latency streaming to Workspace UI, CLI, and extension.
 */

import { z } from 'zod';
import { TaskSchema, TaskCostSchema } from '../entities/task.js';
import { PlanSchema, AgentRoleSchema } from '../entities/spec-plan.js';
import { CommandRiskClassSchema } from '../entities/policy.js';
import { ApprovalDecisionSchema } from '../entities/tool-approval.js';
import { CheckExecutionSchema, ProofPackSchema } from '../entities/proof.js';
import { FindingSchema } from '../entities/finding.js';

export const ForgeEventTypeSchema = z.enum([
  'task.created',
  'plan.proposed',
  'approval.requested',
  'approval.decided',
  'step.started',
  'tool.called',
  'tool.result',
  'diff.proposed',
  'check.completed',
  'finding.raised',
  'proof.updated',
  'pr.opened',
  'task.blocked',
  'task.completed',
  'task.failed',
  'cost.updated',
  'log.message',
]);
export type ForgeEventType = z.infer<typeof ForgeEventTypeSchema>;

// Individual event payload schemas:
export const TaskCreatedPayloadSchema = z.object({
  task: TaskSchema,
});

export const PlanProposedPayloadSchema = z.object({
  taskId: z.string().min(1),
  plan: PlanSchema,
});

export const ApprovalRequestedPayloadSchema = z.object({
  taskId: z.string().min(1),
  toolCallId: z.string().min(1),
  toolName: z.string().min(1),
  arguments: z.record(z.string(), z.unknown()),
  riskClass: CommandRiskClassSchema,
  message: z.string().min(1),
  timeoutMs: z.number().int().positive().optional(),
});

export const ApprovalDecidedPayloadSchema = z.object({
  taskId: z.string().min(1),
  toolCallId: z.string().min(1),
  decision: ApprovalDecisionSchema,
  actor: z.string().min(1),
  reason: z.string().optional(),
});

export const StepStartedPayloadSchema = z.object({
  taskId: z.string().min(1),
  stepId: z.string().min(1),
  stepIndex: z.number().int().nonnegative(),
  role: AgentRoleSchema,
  title: z.string().min(1),
});

export const ToolCalledPayloadSchema = z.object({
  taskId: z.string().min(1),
  toolCallId: z.string().min(1),
  toolName: z.string().min(1),
  arguments: z.record(z.string(), z.unknown()),
  riskClass: CommandRiskClassSchema,
});

export const ToolResultPayloadSchema = z.object({
  taskId: z.string().min(1),
  toolCallId: z.string().min(1),
  toolName: z.string().min(1),
  success: z.boolean(),
  result: z.unknown().optional(),
  error: z.string().optional(),
  durationMs: z.number().int().nonnegative(),
});

export const DiffProposedPayloadSchema = z.object({
  taskId: z.string().min(1),
  filePath: z.string().min(1),
  originalContent: z.string().optional(),
  newContent: z.string(),
  patch: z.string(), // Unified diff format
});

export const CheckCompletedPayloadSchema = z.object({
  taskId: z.string().min(1),
  check: CheckExecutionSchema,
});

export const FindingRaisedPayloadSchema = z.object({
  taskId: z.string().min(1),
  finding: FindingSchema,
});

export const ProofUpdatedPayloadSchema = z.object({
  taskId: z.string().min(1),
  proof: ProofPackSchema,
});

export const PrOpenedPayloadSchema = z.object({
  taskId: z.string().min(1),
  prNumber: z.number().int().positive(),
  prUrl: z.string().url(),
  branchName: z.string().min(1),
  isDraft: z.boolean(),
});

export const TaskBlockedPayloadSchema = z.object({
  taskId: z.string().min(1),
  reason: z.string().min(1),
  requiredAction: z.string().min(1),
});

export const TaskCompletedPayloadSchema = z.object({
  taskId: z.string().min(1),
  proof: ProofPackSchema,
  prUrl: z.string().url().optional(),
});

export const TaskFailedPayloadSchema = z.object({
  taskId: z.string().min(1),
  error: z.string().min(1),
  partialProof: ProofPackSchema.optional(),
});

export const CostUpdatedPayloadSchema = z.object({
  taskId: z.string().min(1),
  cost: TaskCostSchema,
});

export const LogMessagePayloadSchema = z.object({
  taskId: z.string().min(1),
  level: z.enum(['debug', 'info', 'warn', 'error']),
  message: z.string(),
  timestamp: z.string().datetime(),
});

// Unified ForgeEvent envelope schema:
export const ForgeEventSchema = z.object({
  id: z.string().min(1),
  type: ForgeEventTypeSchema,
  taskId: z.string().min(1),
  tenantId: z.string().min(1),
  timestamp: z.string().datetime(),
  payload: z.record(z.string(), z.unknown()),
});
export type ForgeEvent = z.infer<typeof ForgeEventSchema>;
