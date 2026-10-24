/**
 * PR Review Findings & Suggested Patch Schemas.
 *
 * Requirements:
 * - REV-3: Inline findings with severity, category, confidence, and suggested patches.
 * - REV-4: De-duplication and dismissal memory.
 * - FX-23: Closed loop from review to fix.
 */

import { z } from 'zod';

export const FindingSeveritySchema = z.enum(['blocker', 'major', 'minor', 'nit']);
export type FindingSeverity = z.infer<typeof FindingSeveritySchema>;

export const FindingCategorySchema = z.enum([
  'bug',
  'security',
  'performance',
  'test_gap',
  'style',
]);
export type FindingCategory = z.infer<typeof FindingCategorySchema>;

export const FindingStatusSchema = z.enum(['OPEN', 'FIXED', 'DISMISSED']);
export type FindingStatus = z.infer<typeof FindingStatusSchema>;

export const FindingSchema = z.object({
  id: z.string().min(1),
  tenantId: z.string().min(1),
  repositoryId: z.string().min(1),
  prNumber: z.number().int().positive(),
  commitSha: z.string().min(1),
  filePath: z.string().min(1),
  lineStart: z.number().int().positive(),
  lineEnd: z.number().int().positive().optional(),
  severity: FindingSeveritySchema,
  category: FindingCategorySchema,
  confidence: z.number().min(0).max(1), // 0.0 to 1.0 confidence score
  message: z.string().min(1),
  cweId: z.string().optional(), // Common Weakness Enumeration, e.g. "CWE-89"
  suggestedPatch: z.string().optional(), // Unified diff patch
  status: FindingStatusSchema.default('OPEN'),
  dismissedReason: z.string().optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type Finding = z.infer<typeof FindingSchema>;
