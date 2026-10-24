/**
 * Spec Mode, Plan Mode, Roles, and PlanStep Schemas.
 *
 * Requirements:
 * - FX-2: Spec Mode: request to requirements, design, acceptance criteria, task list.
 * - FX-3: Plan mode with editable steps and explicit verification commands.
 * - FX-4: Specialized roles: architect, coder, debugger, tester, security_reviewer, verifier.
 */

import { z } from 'zod';

export const AgentRoleSchema = z.enum([
  'architect',
  'coder',
  'debugger',
  'tester',
  'security_reviewer',
  'verifier',
]);
export type AgentRole = z.infer<typeof AgentRoleSchema>;

export const StepStatusSchema = z.enum([
  'PENDING',
  'RUNNING',
  'COMPLETED',
  'FAILED',
  'SKIPPED',
]);
export type StepStatus = z.infer<typeof StepStatusSchema>;

export const VerificationCommandSchema = z.object({
  command: z.string().min(1, 'Command string is required'),
  expectedExitCode: z.number().int().default(0),
  timeoutSeconds: z.number().int().positive().default(300),
  description: z.string().optional(),
});
export type VerificationCommand = z.infer<typeof VerificationCommandSchema>;

export const PlanStepSchema = z.object({
  id: z.string().min(1),
  stepIndex: z.number().int().nonnegative(),
  title: z.string().min(1),
  description: z.string().min(1),
  role: AgentRoleSchema.default('coder'),
  verification: VerificationCommandSchema,
  status: StepStatusSchema.default('PENDING'),
  humanOverride: z.boolean().default(false),
  overrideReason: z.string().optional(),
  error: z.string().optional(),
  startedAt: z.string().datetime().optional(),
  completedAt: z.string().datetime().optional(),
});
export type PlanStep = z.infer<typeof PlanStepSchema>;

export const SpecSchema = z.object({
  id: z.string().min(1),
  taskId: z.string().min(1),
  tenantId: z.string().min(1),
  requirements: z.string().min(1), // Markdown content: user stories & acceptance criteria
  design: z.string().min(1),       // Markdown content: components, data, API changes
  risks: z.array(z.string()).default([]),
  approved: z.boolean().default(false),
  approvedByUserId: z.string().optional(),
  approvedAt: z.string().datetime().optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type Spec = z.infer<typeof SpecSchema>;

export const PlanSchema = z.object({
  id: z.string().min(1),
  taskId: z.string().min(1),
  tenantId: z.string().min(1),
  steps: z.array(PlanStepSchema).min(1, 'A plan must contain at least one step'),
  approved: z.boolean().default(false),
  approvedByUserId: z.string().optional(),
  approvedAt: z.string().datetime().optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type Plan = z.infer<typeof PlanSchema>;
