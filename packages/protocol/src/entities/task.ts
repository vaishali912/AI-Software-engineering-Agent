/**
 * Task and TaskRun State Machine Schemas.
 *
 * Requirements:
 * - AG-1: Agent loop (plan, gather context, propose, approve, apply, verify, iterate, summarize).
 * - FX-4, FX-11, FX-12, FX-13: Durable state machine, bounds, debug iterations <= 3.
 * - Appendix B: Task, TaskRun.
 */

import { z } from 'zod';
import { AutonomyLevelSchema } from './policy.js';

export const TaskStatusSchema = z.enum([
  'INTAKE',
  'SPEC',
  'PLAN',
  'APPROVAL',
  'EXECUTE',
  'VERIFY',
  'DEBUG',
  'REVIEW',
  'SECURITY',
  'PROOF',
  'PR',
  'DONE',
  // Terminal / interrupt states:
  'BLOCKED',
  'FAILED',
  'CANCELLED',
  'PAUSED',
]);
export type TaskStatus = z.infer<typeof TaskStatusSchema>;

export const TaskBudgetSchema = z.object({
  maxTokens: z.number().int().positive().default(500_000),
  maxCostUsd: z.number().positive().default(5.0),
  maxDebugIterations: z.number().int().min(1).max(5).default(3),
  maxWallClockSeconds: z.number().int().positive().default(1800), // 30 minutes
});
export type TaskBudget = z.infer<typeof TaskBudgetSchema>;

export const TaskCostSchema = z.object({
  promptTokens: z.number().int().nonnegative().default(0),
  completionTokens: z.number().int().nonnegative().default(0),
  totalTokens: z.number().int().nonnegative().default(0),
  costUsd: z.number().nonnegative().default(0),
});
export type TaskCost = z.infer<typeof TaskCostSchema>;

export const TaskSchema = z.object({
  id: z.string().min(1),
  tenantId: z.string().min(1),
  organizationId: z.string().min(1),
  repositoryId: z.string().min(1),
  creatorUserId: z.string().min(1),
  title: z.string().min(1),
  prompt: z.string().min(1),
  status: TaskStatusSchema.default('INTAKE'),
  autonomyLevel: AutonomyLevelSchema.default('L1_COPILOT'),
  branchName: z.string().optional(),
  baseBranch: z.string().default('main'),
  prNumber: z.number().int().positive().optional(),
  prUrl: z.string().url().optional(),
  budget: TaskBudgetSchema.default({
    maxTokens: 500_000,
    maxCostUsd: 5.0,
    maxDebugIterations: 3,
    maxWallClockSeconds: 1800,
  }),
  cost: TaskCostSchema.default({
    promptTokens: 0,
    completionTokens: 0,
    totalTokens: 0,
    costUsd: 0,
  }),
  currentStepIndex: z.number().int().nonnegative().default(0),
  debugIteration: z.number().int().min(0).max(3).default(0),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  completedAt: z.string().datetime().optional(),
});
export type Task = z.infer<typeof TaskSchema>;

export const TaskRunSchema = z.object({
  id: z.string().min(1),
  taskId: z.string().min(1),
  tenantId: z.string().min(1),
  status: TaskStatusSchema,
  startedAt: z.string().datetime(),
  endedAt: z.string().datetime().optional(),
  error: z.string().optional(),
});
export type TaskRun = z.infer<typeof TaskRunSchema>;
