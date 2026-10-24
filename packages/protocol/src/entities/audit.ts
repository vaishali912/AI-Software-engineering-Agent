/**
 * Audit Log and Model Call Telemetry Schemas.
 *
 * Requirements:
 * - SAF-6: Complete action transcript logged locally and to enterprise audit stream.
 * - ENT-4: Immutable, queryable, exportable audit log (append-only).
 * - Section 23.9: Traced model calls with prompt hash, model, tokens, latency, cost.
 */

import { z } from 'zod';

export const AuditEventSchema = z.object({
  id: z.string().min(1),
  tenantId: z.string().min(1),
  organizationId: z.string().min(1),
  repositoryId: z.string().optional(),
  taskId: z.string().optional(),
  actor: z.string().min(1), // User ID, API key ID, or system
  action: z.string().min(1), // e.g., "tool.execute", "policy.update", "approval.decide"
  resourceType: z.string().min(1), // e.g., "Task", "ToolCall", "Policy"
  resourceId: z.string().min(1),
  payload: z.record(z.string(), z.unknown()).default({}),
  ipAddress: z.string().optional(),
  userAgent: z.string().optional(),
  timestamp: z.string().datetime(),
});
export type AuditEvent = z.infer<typeof AuditEventSchema>;

export const ModelCallSchema = z.object({
  id: z.string().min(1),
  tenantId: z.string().min(1),
  taskId: z.string().optional(),
  stepIndex: z.number().int().nonnegative().optional(),
  role: z.string().optional(),
  provider: z.string().min(1), // e.g. "anthropic", "openai", "google"
  model: z.string().min(1),
  promptHash: z.string().min(1),
  promptTokens: z.number().int().nonnegative(),
  completionTokens: z.number().int().nonnegative(),
  totalTokens: z.number().int().nonnegative(),
  latencyMs: z.number().int().nonnegative(),
  costUsd: z.number().nonnegative(),
  cachedTokens: z.number().int().nonnegative().default(0),
  finishReason: z.string().optional(),
  timestamp: z.string().datetime(),
});
export type ModelCall = z.infer<typeof ModelCallSchema>;
