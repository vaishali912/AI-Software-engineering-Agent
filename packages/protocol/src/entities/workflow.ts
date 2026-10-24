/**
 * Workflow and Automation Schemas.
 *
 * Requirements:
 * - FX-27: YAML/JSON workflow builder.
 * - Section 23.7: Workflow triggers (github_issue, pr_opened, schedule, manual).
 */

import { z } from 'zod';
import { AutonomyLevelSchema } from './policy.js';
import { AgentRoleSchema } from './spec-plan.js';

export const WorkflowTriggerTypeSchema = z.enum([
  'github_issue',
  'pr_opened',
  'schedule',
  'manual',
  'webhook',
]);
export type WorkflowTriggerType = z.infer<typeof WorkflowTriggerTypeSchema>;

export const WorkflowTriggerSchema = z.object({
  type: WorkflowTriggerTypeSchema,
  label: z.string().optional(),
  cron: z.string().optional(),
  branches: z.array(z.string()).optional(),
});
export type WorkflowTrigger = z.infer<typeof WorkflowTriggerSchema>;

export const WorkflowStepSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  role: AgentRoleSchema.optional(),
  action: z.string().min(1),
  maxIterations: z.number().int().positive().optional(),
  requireApproval: z.boolean().default(false),
  checks: z.array(z.string()).optional(),
  config: z.record(z.string(), z.unknown()).optional(),
});
export type WorkflowStep = z.infer<typeof WorkflowStepSchema>;

export const WorkflowSchema = z.object({
  id: z.string().min(1),
  tenantId: z.string().min(1),
  organizationId: z.string().min(1),
  repositoryId: z.string().optional(),
  name: z.string().min(1),
  description: z.string().optional(),
  trigger: WorkflowTriggerSchema,
  autonomy: AutonomyLevelSchema.default('L1_COPILOT'),
  steps: z.array(WorkflowStepSchema).min(1),
  isActive: z.boolean().default(true),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type Workflow = z.infer<typeof WorkflowSchema>;

export const WorkflowRunStatusSchema = z.enum([
  'QUEUED',
  'RUNNING',
  'COMPLETED',
  'FAILED',
  'CANCELLED',
]);
export type WorkflowRunStatus = z.infer<typeof WorkflowRunStatusSchema>;

export const WorkflowRunSchema = z.object({
  id: z.string().min(1),
  workflowId: z.string().min(1),
  tenantId: z.string().min(1),
  taskId: z.string().optional(),
  status: WorkflowRunStatusSchema.default('QUEUED'),
  triggerPayload: z.record(z.string(), z.unknown()).optional(),
  currentStepIndex: z.number().int().nonnegative().default(0),
  startedAt: z.string().datetime().optional(),
  completedAt: z.string().datetime().optional(),
  error: z.string().optional(),
});
export type WorkflowRun = z.infer<typeof WorkflowRunSchema>;
