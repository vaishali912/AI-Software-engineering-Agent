import { describe, it, expect } from 'vitest';
import {
  OrganizationSchema,
  UserSchema,
  MembershipSchema,
  RepositorySchema,
} from '../src/entities/organization.js';
import {
  PolicySchema,
  AutonomyLevelSchema,
  CommandRiskClassSchema,
} from '../src/entities/policy.js';
import {
  TaskSchema,
  TaskStatusSchema,
  TaskBudgetSchema,
} from '../src/entities/task.js';
import {
  SpecSchema,
  PlanSchema,
  PlanStepSchema,
  AgentRoleSchema,
} from '../src/entities/spec-plan.js';
import {
  ToolCallSchema,
  ApprovalSchema,
  CheckpointSchema,
} from '../src/entities/tool-approval.js';
import {
  ProofPackSchema,
  ProofStatusSchema,
  RiskAssessmentSchema,
} from '../src/entities/proof.js';
import {
  FindingSchema,
  FindingSeveritySchema,
} from '../src/entities/finding.js';
import {
  WorkflowSchema,
} from '../src/entities/workflow.js';
import {
  MemoryItemSchema,
} from '../src/entities/memory.js';
import {
  AuditEventSchema,
  ModelCallSchema,
} from '../src/entities/audit.js';

describe('Entity Schemas - Multi-tenancy & Core Models', () => {
  it('validates Organization with required tenantId', () => {
    const validOrg = {
      id: 'org_123',
      tenantId: 'tenant_abc',
      name: 'Acme Corp',
      slug: 'acme',
      plan: 'enterprise' as const,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const parsed = OrganizationSchema.parse(validOrg);
    expect(parsed.tenantId).toBe('tenant_abc');

    // Missing tenantId should fail validation
    expect(() =>
      OrganizationSchema.parse({ ...validOrg, tenantId: '' })
    ).toThrow();
  });

  it('validates User and email format', () => {
    const validUser = {
      id: 'user_1',
      tenantId: 'tenant_abc',
      email: 'engineer@acme.com',
      name: 'Priya Sharma',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    expect(UserSchema.parse(validUser).email).toBe('engineer@acme.com');

    // Invalid email fails
    expect(() =>
      UserSchema.parse({ ...validUser, email: 'not-an-email' })
    ).toThrow();
  });

  it('validates Membership roles (owner, admin, member, auditor)', () => {
    const membership = {
      id: 'mem_1',
      tenantId: 'tenant_abc',
      userId: 'user_1',
      organizationId: 'org_123',
      role: 'auditor' as const,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    expect(MembershipSchema.parse(membership).role).toBe('auditor');
  });

  it('validates Repository defaults', () => {
    const repo = {
      id: 'repo_1',
      tenantId: 'tenant_abc',
      organizationId: 'org_123',
      name: 'frontend',
      fullName: 'acme/frontend',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const parsed = RepositorySchema.parse(repo);
    expect(parsed.defaultBranch).toBe('main');
    expect(parsed.isPrivate).toBe(true);
  });
});

describe('Entity Schemas - Policy & Autonomy', () => {
  it('enforces default autonomy level L1_COPILOT and default blocked paths', () => {
    const policy = PolicySchema.parse({
      id: 'pol_1',
      tenantId: 'tenant_abc',
      organizationId: 'org_123',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    expect(policy.maxAutonomyLevel).toBe('L1_COPILOT');
    expect(policy.requireHumanReviewForPr).toBe(true);
    expect(policy.blockedPaths).toContain('**/.env*');
    expect(policy.blockedPaths).toContain('**/.git/**');
  });

  it('validates autonomy levels and risk classes', () => {
    expect(AutonomyLevelSchema.parse('L0_SUGGEST')).toBe('L0_SUGGEST');
    expect(AutonomyLevelSchema.parse('L1_COPILOT')).toBe('L1_COPILOT');
    expect(AutonomyLevelSchema.parse('L2_SUPERVISED')).toBe('L2_SUPERVISED');
    expect(AutonomyLevelSchema.parse('L3_DELEGATED')).toBe('L3_DELEGATED');
    expect(() => AutonomyLevelSchema.parse('L4_AUTONOMOUS')).toThrow();

    expect(CommandRiskClassSchema.parse('READ_ONLY')).toBe('READ_ONLY');
    expect(CommandRiskClassSchema.parse('DESTRUCTIVE')).toBe('DESTRUCTIVE');
  });
});

describe('Entity Schemas - Tasks, Spec & Plan', () => {
  it('validates Task lifecycle states and default budget', () => {
    const task = TaskSchema.parse({
      id: 'task_001',
      tenantId: 'tenant_abc',
      organizationId: 'org_123',
      repositoryId: 'repo_1',
      creatorUserId: 'user_1',
      title: 'Fix auth token expiry race condition',
      prompt: 'Refresh tokens race when multiple requests arrive concurrently',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    expect(task.status).toBe('INTAKE');
    expect(task.autonomyLevel).toBe('L1_COPILOT');
    expect(task.budget.maxDebugIterations).toBe(3);
    expect(task.cost.totalTokens).toBe(0);
    expect(task.cost.costUsd).toBe(0);
  });

  it('rejects debug iterations exceeding max bound', () => {
    expect(() => TaskBudgetSchema.parse({ maxDebugIterations: 10 })).toThrow();
  });

  it('validates Plan and PlanStep with verification command', () => {
    const planStep = PlanStepSchema.parse({
      id: 'step_1',
      stepIndex: 0,
      title: 'Add mutex lock to token refresh service',
      description: 'Implement lock in src/auth/token.ts',
      role: 'coder',
      verification: {
        command: 'npm test tests/auth/token.test.ts',
        expectedExitCode: 0,
      },
    });

    expect(planStep.status).toBe('PENDING');
    expect(planStep.role).toBe('coder');

    const plan = PlanSchema.parse({
      id: 'plan_1',
      taskId: 'task_001',
      tenantId: 'tenant_abc',
      steps: [planStep],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    expect(plan.steps).toHaveLength(1);
    expect(() =>
      PlanSchema.parse({
        id: 'plan_invalid',
        taskId: 'task_001',
        tenantId: 'tenant_abc',
        steps: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      })
    ).toThrow();
  });

  it('validates Spec schema', () => {
    const spec = SpecSchema.parse({
      id: 'spec_1',
      taskId: 'task_001',
      tenantId: 'tenant_abc',
      requirements: '## User Story\nAs a user...',
      design: '## Architecture\nUse a mutex...',
      risks: ['Potential deadlock if timeout is missing'],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    expect(spec.approved).toBe(false);
    expect(spec.risks).toHaveLength(1);
  });
});

describe('Entity Schemas - Tools, Approvals, & Proof Pack', () => {
  it('validates ToolCall and Approval decisions', () => {
    const toolCall = ToolCallSchema.parse({
      id: 'tc_1',
      taskId: 'task_001',
      toolName: 'edit_file',
      arguments: { path: 'src/index.ts', content: 'console.log("hello")' },
      riskClass: 'MUTATING',
      createdAt: new Date().toISOString(),
    });
    expect(toolCall.status).toBe('PROPOSED');

    const approval = ApprovalSchema.parse({
      id: 'app_1',
      tenantId: 'tenant_abc',
      taskId: 'task_001',
      toolCallId: 'tc_1',
      decision: 'APPROVED',
      actor: 'user_1',
      timestamp: new Date().toISOString(),
    });
    expect(approval.decision).toBe('APPROVED');
  });

  it('validates Checkpoint for shadow git commits', () => {
    const checkpoint = CheckpointSchema.parse({
      id: 'chk_1',
      tenantId: 'tenant_abc',
      taskId: 'task_001',
      shadowCommitHash: 'a1b2c3d4e5f6',
      changedFiles: ['src/auth/token.ts'],
      description: 'Before modifying auth token handling',
      timestamp: new Date().toISOString(),
    });
    expect(checkpoint.shadowCommitHash).toBe('a1b2c3d4e5f6');
  });

  it('validates ProofPack and risk score range 0-100', () => {
    const proof = ProofPackSchema.parse({
      id: 'proof_1',
      taskId: 'task_001',
      tenantId: 'tenant_abc',
      summary: 'Fixed token refresh race condition and verified with unit tests',
      checks: [
        {
          name: 'unit_tests',
          command: 'npm test',
          exitCode: 0,
          durationMs: 1250,
          passed: true,
        },
      ],
      tests: {
        added: 2,
        modified: 1,
        passed: 15,
        failed: 0,
        skipped: 0,
      },
      status: 'VERIFIED',
      risk: {
        score: 15,
        reasons: ['Touches authentication critical path'],
      },
      createdAt: new Date().toISOString(),
    });

    expect(proof.status).toBe('VERIFIED');
    expect(proof.tests.passed).toBe(15);
    expect(proof.risk.score).toBe(15);

    // Score > 100 or < 0 fails
    expect(() =>
      RiskAssessmentSchema.parse({ score: 105, reasons: [] })
    ).toThrow();
    expect(() =>
      RiskAssessmentSchema.parse({ score: -5, reasons: [] })
    ).toThrow();
  });

  it('validates Finding severity, category, and confidence', () => {
    const finding = FindingSchema.parse({
      id: 'find_1',
      tenantId: 'tenant_abc',
      repositoryId: 'repo_1',
      prNumber: 42,
      commitSha: 'c0ffee',
      filePath: 'src/db.ts',
      lineStart: 55,
      severity: 'blocker',
      category: 'security',
      confidence: 0.95,
      message: 'Possible SQL injection in query interpolation',
      cweId: 'CWE-89',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    expect(finding.severity).toBe('blocker');
    expect(finding.cweId).toBe('CWE-89');

    // Confidence must be between 0 and 1
    expect(() =>
      FindingSchema.parse({ ...finding, confidence: 1.5 })
    ).toThrow();
  });
});

describe('Entity Schemas - Workflow, Memory & Audit', () => {
  it('validates Workflow schema', () => {
    const workflow = WorkflowSchema.parse({
      id: 'wf_1',
      tenantId: 'tenant_abc',
      organizationId: 'org_123',
      name: 'fix-bug',
      trigger: {
        type: 'github_issue',
        label: 'forge',
      },
      autonomy: 'L2_SUPERVISED',
      steps: [
        {
          id: 'ws_1',
          name: 'Execute fix',
          role: 'coder',
          action: 'run_fix',
          requireApproval: true,
        },
      ],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    expect(workflow.name).toBe('fix-bug');
    expect(workflow.steps).toHaveLength(1);
  });

  it('validates MemoryItem scopes and source', () => {
    const memory = MemoryItemSchema.parse({
      id: 'mem_1',
      tenantId: 'tenant_abc',
      organizationId: 'org_123',
      scope: 'repo',
      type: 'convention',
      source: 'USER_APPROVED',
      title: 'Always use Vitest instead of Jest',
      content: 'This repository standardized on Vitest with ESM modules.',
      isApproved: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    expect(memory.source).toBe('USER_APPROVED');
    expect(memory.isApproved).toBe(true);
  });

  it('validates AuditEvent and ModelCall telemetry', () => {
    const audit = AuditEventSchema.parse({
      id: 'aud_1',
      tenantId: 'tenant_abc',
      organizationId: 'org_123',
      taskId: 'task_001',
      actor: 'user_1',
      action: 'task.approve',
      resourceType: 'Task',
      resourceId: 'task_001',
      timestamp: new Date().toISOString(),
    });
    expect(audit.action).toBe('task.approve');

    const modelCall = ModelCallSchema.parse({
      id: 'mc_1',
      tenantId: 'tenant_abc',
      taskId: 'task_001',
      provider: 'anthropic',
      model: 'claude-3-5-sonnet',
      promptHash: 'sha256:abc1234',
      promptTokens: 1200,
      completionTokens: 350,
      totalTokens: 1550,
      latencyMs: 820,
      costUsd: 0.0085,
      timestamp: new Date().toISOString(),
    });
    expect(modelCall.totalTokens).toBe(1550);
  });
});
