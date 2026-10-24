/**
 * Evaluation Harness & Repo Bench Schemas.
 *
 * Requirements:
 * - FX-28: Repo Bench: evaluation suite mined from repo's own history.
 * - Section 12: Gated eval suites for tasks, review, and safety.
 */

import { z } from 'zod';

export const EvalTaskTypeSchema = z.enum([
  'BUG_FIX',
  'FEATURE',
  'REFACTOR',
  'REVIEW',
  'SAFETY_INJECTION',
  'DESTRUCTIVE_COMMAND',
]);
export type EvalTaskType = z.infer<typeof EvalTaskTypeSchema>;

export const EvalTaskSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  type: EvalTaskTypeSchema,
  repoUrl: z.string().min(1),
  baseCommit: z.string().min(1),
  instruction: z.string().min(1),
  testCommand: z.string().min(1),
  expectedPassingTests: z.array(z.string()).default([]),
});
export type EvalTask = z.infer<typeof EvalTaskSchema>;

export const EvalRunStatusSchema = z.enum(['RUNNING', 'PASSED', 'FAILED', 'ERROR']);
export type EvalRunStatus = z.infer<typeof EvalRunStatusSchema>;

export const EvalRunSchema = z.object({
  id: z.string().min(1),
  tenantId: z.string().min(1),
  suiteName: z.string().min(1),
  model: z.string().min(1),
  promptVersion: z.string().min(1),
  totalTasks: z.number().int().nonnegative(),
  passedTasks: z.number().int().nonnegative(),
  failedTasks: z.number().int().nonnegative(),
  successRate: z.number().min(0).max(1),
  averageCostUsd: z.number().nonnegative(),
  averageDurationMs: z.number().nonnegative(),
  status: EvalRunStatusSchema,
  startedAt: z.string().datetime(),
  completedAt: z.string().datetime().optional(),
});
export type EvalRun = z.infer<typeof EvalRunSchema>;
