/**
 * Autonomy Levels, Risk Classes, and Policy Schemas.
 *
 * Requirements:
 * - FX-1: Autonomy levels L0 to L3 with per-action approval.
 * - SAF-1 to SAF-3: Command risk classes, workspace boundary, approval requirements.
 * - SAF-7: Admin policy as code (allowed commands, blocked paths, spend caps).
 */

import { z } from 'zod';

export const AutonomyLevelSchema = z.enum([
  'L0_SUGGEST',    // Read-only; proposes diffs, never writes
  'L1_COPILOT',    // Writes and commands require human approval (Default)
  'L2_SUPERVISED', // Pre-approved command patterns and paths run without prompts
  'L3_DELEGATED',  // Runs whole task in cloud sandbox, opens PR. Never merges.
]);
export type AutonomyLevel = z.infer<typeof AutonomyLevelSchema>;

export const CommandRiskClassSchema = z.enum([
  'READ_ONLY',   // Safe reads inside workspace
  'BUILD_TEST',   // Non-destructive build, test, and typecheck commands
  'MUTATING',     // File system modifications, package installations
  'NETWORK',      // Outbound network requests, web fetches
  'DESTRUCTIVE',  // Deletions, git reset/force, kill, drop operations
]);
export type CommandRiskClass = z.infer<typeof CommandRiskClassSchema>;

export const PolicyRuleSchema = z.object({
  id: z.string().min(1),
  pattern: z.string().min(1), // Glob or regex pattern (e.g., "npm test*", "src/**")
  riskClass: CommandRiskClassSchema,
  action: z.enum(['ALLOW', 'REQUIRE_APPROVAL', 'BLOCK']),
  description: z.string().optional(),
});
export type PolicyRule = z.infer<typeof PolicyRuleSchema>;

export const PolicySchema = z.object({
  id: z.string().min(1),
  tenantId: z.string().min(1),
  organizationId: z.string().min(1),
  repositoryId: z.string().optional(), // Nullable: applies org-wide if omitted
  maxAutonomyLevel: AutonomyLevelSchema.default('L1_COPILOT'),
  blockedPaths: z.array(z.string()).default([
    '**/.env*',
    '**/secrets/**',
    '**/.git/**',
    '**/*id_rsa*',
    '**/*.pem',
  ]),
  allowedCommands: z.array(z.string()).default([
    'npm test*',
    'npm run lint*',
    'npm run typecheck*',
    'pytest*',
    'git status*',
    'git diff*',
    'git log*',
  ]),
  requireHumanReviewForPr: z.boolean().default(true),
  dailySpendCapUsd: z.number().nonnegative().default(50.0),
  perTaskCostCeilingUsd: z.number().nonnegative().default(5.0),
  rules: z.array(PolicyRuleSchema).default([]),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type Policy = z.infer<typeof PolicySchema>;
