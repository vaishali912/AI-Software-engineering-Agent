/**
 * ToolCall, Approval, and Checkpoint Schemas.
 *
 * Requirements:
 * - AG-3: Checkpoint before every write batch; one-command undo using shadow git commits.
 * - AG-4: Typed tool schemas, structured errors.
 * - SAF-1, SAF-6: Explicit approvals, append-only audit records.
 */

import { z } from 'zod';
import { CommandRiskClassSchema } from './policy.js';

export const ToolCallStatusSchema = z.enum([
  'PROPOSED',
  'WAITING_APPROVAL',
  'APPROVED',
  'EXECUTING',
  'COMPLETED',
  'REJECTED',
  'FAILED',
]);
export type ToolCallStatus = z.infer<typeof ToolCallStatusSchema>;

export const ToolCallSchema = z.object({
  id: z.string().min(1),
  taskId: z.string().min(1),
  toolName: z.string().min(1),
  arguments: z.record(z.string(), z.unknown()),
  riskClass: CommandRiskClassSchema,
  status: ToolCallStatusSchema.default('PROPOSED'),
  result: z.unknown().optional(),
  error: z.string().optional(),
  durationMs: z.number().int().nonnegative().optional(),
  createdAt: z.string().datetime(),
  completedAt: z.string().datetime().optional(),
});
export type ToolCall = z.infer<typeof ToolCallSchema>;

export const ApprovalDecisionSchema = z.enum([
  'APPROVED',
  'REJECTED',
  'OVERRIDDEN',
]);
export type ApprovalDecision = z.infer<typeof ApprovalDecisionSchema>;

export const ApprovalSchema = z.object({
  id: z.string().min(1),
  tenantId: z.string().min(1),
  taskId: z.string().min(1),
  toolCallId: z.string().min(1),
  decision: ApprovalDecisionSchema,
  actor: z.string().min(1), // User ID, email, or "system_policy"
  reason: z.string().optional(),
  timestamp: z.string().datetime(),
});
export type Approval = z.infer<typeof ApprovalSchema>;

export const CheckpointSchema = z.object({
  id: z.string().min(1),
  tenantId: z.string().min(1),
  taskId: z.string().min(1),
  shadowCommitHash: z.string().min(1),
  parentCommitHash: z.string().optional(),
  changedFiles: z.array(z.string()).default([]),
  description: z.string().min(1),
  timestamp: z.string().datetime(),
});
export type Checkpoint = z.infer<typeof CheckpointSchema>;
