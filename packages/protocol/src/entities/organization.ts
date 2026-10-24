/**
 * Multi-tenant Organization, User, Membership, and Repository Schemas.
 *
 * Requirement ENT-1: Multi-tenant org model with roles (owner, admin, member, auditor)
 * and a tenant ID on every record.
 */

import { z } from 'zod';

export const UserRoleSchema = z.enum(['owner', 'admin', 'member', 'auditor']);
export type UserRole = z.infer<typeof UserRoleSchema>;

export const OrganizationSchema = z.object({
  id: z.string().min(1, 'Organization ID is required'),
  tenantId: z.string().min(1, 'Tenant ID is required'),
  name: z.string().min(1, 'Organization name is required'),
  slug: z.string().min(1, 'Organization slug is required'),
  plan: z.enum(['free', 'pro', 'team', 'enterprise']).default('team'),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type Organization = z.infer<typeof OrganizationSchema>;

export const UserSchema = z.object({
  id: z.string().min(1, 'User ID is required'),
  tenantId: z.string().min(1, 'Tenant ID is required'),
  email: z.string().email('Invalid email address'),
  name: z.string().min(1, 'User name is required'),
  avatarUrl: z.string().url().optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type User = z.infer<typeof UserSchema>;

export const MembershipSchema = z.object({
  id: z.string().min(1, 'Membership ID is required'),
  tenantId: z.string().min(1, 'Tenant ID is required'),
  userId: z.string().min(1, 'User ID is required'),
  organizationId: z.string().min(1, 'Organization ID is required'),
  role: UserRoleSchema,
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type Membership = z.infer<typeof MembershipSchema>;

export const RepositorySchema = z.object({
  id: z.string().min(1, 'Repository ID is required'),
  tenantId: z.string().min(1, 'Tenant ID is required'),
  organizationId: z.string().min(1, 'Organization ID is required'),
  name: z.string().min(1, 'Repository name is required'),
  fullName: z.string().min(1, 'Repository full name is required (e.g. org/repo)'),
  defaultBranch: z.string().min(1).default('main'),
  isPrivate: z.boolean().default(true),
  cloneUrl: z.string().url().optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type Repository = z.infer<typeof RepositorySchema>;
