/**
 * Project Memory Schemas.
 *
 * Requirements:
 * - FX-14 & Section 23.8: Persistent project memory items with scope, type, and source.
 * - Only user-approved items are injected into context; exportable as AGENTS.md.
 */

import { z } from 'zod';

export const MemoryScopeSchema = z.enum(['org', 'repo', 'path']);
export type MemoryScope = z.infer<typeof MemoryScopeSchema>;

export const MemoryTypeSchema = z.enum([
  'convention',
  'decision',
  'known_failure',
  'preference',
]);
export type MemoryType = z.infer<typeof MemoryTypeSchema>;

export const MemorySourceSchema = z.enum([
  'USER_APPROVED',
  'AGENT_PROPOSED',
]);
export type MemorySource = z.infer<typeof MemorySourceSchema>;

export const MemoryItemSchema = z.object({
  id: z.string().min(1),
  tenantId: z.string().min(1),
  organizationId: z.string().min(1),
  repositoryId: z.string().optional(),
  targetPath: z.string().optional(), // For path-scoped memory
  scope: MemoryScopeSchema,
  type: MemoryTypeSchema,
  source: MemorySourceSchema.default('AGENT_PROPOSED'),
  title: z.string().min(1),
  content: z.string().min(1),
  isApproved: z.boolean().default(false),
  approvedByUserId: z.string().optional(),
  approvedAt: z.string().datetime().optional(),
  expiresAt: z.string().datetime().optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type MemoryItem = z.infer<typeof MemoryItemSchema>;
