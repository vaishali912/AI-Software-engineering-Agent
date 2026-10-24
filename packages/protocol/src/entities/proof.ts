/**
 * Proof Pack & Evidence Schemas.
 *
 * Requirements:
 * - FX-6: Proof Pack v1 (tests, logs, diffs, status, Check Run).
 * - FX-29: Browser verification evidence.
 * - Section 23.5: Versioned evidence bundle, status rules (VERIFIED, PARTIAL, UNVERIFIED).
 */

import { z } from 'zod';
import { TaskCostSchema } from './task.js';

export const ProofStatusSchema = z.enum([
  'VERIFIED',   // Relevant tests passing, lint/typecheck clean, no blocker/major security issues
  'PARTIAL',    // Some checks could not run (with explanation)
  'UNVERIFIED', // No meaningful verification checks ran
]);
export type ProofStatus = z.infer<typeof ProofStatusSchema>;

export const FileChangeRationaleSchema = z.object({
  filePath: z.string().min(1),
  rationale: z.string().min(1),
  additions: z.number().int().nonnegative().default(0),
  deletions: z.number().int().nonnegative().default(0),
});
export type FileChangeRationale = z.infer<typeof FileChangeRationaleSchema>;

export const CheckExecutionSchema = z.object({
  name: z.string().min(1),
  command: z.string().min(1),
  exitCode: z.number().int(),
  durationMs: z.number().int().nonnegative(),
  logRef: z.string().optional(),
  passed: z.boolean(),
});
export type CheckExecution = z.infer<typeof CheckExecutionSchema>;

export const TestSummarySchema = z.object({
  added: z.number().int().nonnegative().default(0),
  modified: z.number().int().nonnegative().default(0),
  passed: z.number().int().nonnegative().default(0),
  failed: z.number().int().nonnegative().default(0),
  skipped: z.number().int().nonnegative().default(0),
});
export type TestSummary = z.infer<typeof TestSummarySchema>;

export const SecurityScanSchema = z.object({
  secretsDetected: z.number().int().nonnegative().default(0),
  dependencyVulnerabilitiesCount: z.number().int().nonnegative().default(0),
  blockerFindingsCount: z.number().int().nonnegative().default(0),
  majorFindingsCount: z.number().int().nonnegative().default(0),
  minorFindingsCount: z.number().int().nonnegative().default(0),
  passed: z.boolean().default(true),
});
export type SecurityScan = z.infer<typeof SecurityScanSchema>;

export const BrowserEvidenceSchema = z.object({
  url: z.string().url().optional(),
  screenshotPaths: z.array(z.string()).default([]),
  consoleErrors: z.array(z.string()).default([]),
  recordingRef: z.string().optional(),
});
export type BrowserEvidence = z.infer<typeof BrowserEvidenceSchema>;

export const RiskAssessmentSchema = z.object({
  score: z.number().min(0).max(100), // 0 = lowest risk, 100 = highest risk
  reasons: z.array(z.string()).default([]),
});
export type RiskAssessment = z.infer<typeof RiskAssessmentSchema>;

export const ProofPackSchema = z.object({
  id: z.string().min(1),
  taskId: z.string().min(1),
  tenantId: z.string().min(1),
  summary: z.string().min(1),
  specRefs: z.array(z.string()).default([]),
  filesChanged: z.array(FileChangeRationaleSchema).default([]),
  checks: z.array(CheckExecutionSchema).default([]),
  tests: TestSummarySchema.default({
    added: 0,
    modified: 0,
    passed: 0,
    failed: 0,
    skipped: 0,
  }),
  coverageDelta: z.number().optional(), // percentage change, e.g. +1.5
  security: SecurityScanSchema.default({
    secretsDetected: 0,
    dependencyVulnerabilitiesCount: 0,
    blockerFindingsCount: 0,
    majorFindingsCount: 0,
    minorFindingsCount: 0,
    passed: true,
  }),
  browserEvidence: BrowserEvidenceSchema.optional(),
  risk: RiskAssessmentSchema.default({ score: 0, reasons: [] }),
  unresolvedIssues: z.array(z.string()).default([]),
  humanOverrides: z.array(z.string()).default([]),
  cost: TaskCostSchema.default({
    promptTokens: 0,
    completionTokens: 0,
    totalTokens: 0,
    costUsd: 0,
  }),
  status: ProofStatusSchema.default('UNVERIFIED'),
  checkRunId: z.string().optional(), // GitHub Check Run ID
  checkRunUrl: z.string().url().optional(),
  createdAt: z.string().datetime(),
  signature: z.string().optional(),
});
export type ProofPack = z.infer<typeof ProofPackSchema>;
