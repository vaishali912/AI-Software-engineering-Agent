import { describe, it, expect } from 'vitest';
import {
  ForgeEventSchema,
  ForgeEventTypeSchema,
  TaskCreatedPayloadSchema,
  PlanProposedPayloadSchema,
  ApprovalRequestedPayloadSchema,
  ApprovalDecidedPayloadSchema,
  DiffProposedPayloadSchema,
  CheckCompletedPayloadSchema,
  ProofUpdatedPayloadSchema,
  CostUpdatedPayloadSchema,
} from '../src/events/events.js';
import {
  JsonRpcRequestSchema,
  JsonRpcResponseSchema,
  JsonRpcNotificationSchema,
  JsonRpcErrors,
  createEventNotification,
  createSuccessResponse,
  createErrorResponse,
} from '../src/events/jsonrpc.js';

describe('Event Schemas - Streaming & Envelopes', () => {
  it('validates all event type enum values', () => {
    const validTypes = [
      'task.created',
      'plan.proposed',
      'approval.requested',
      'approval.decided',
      'step.started',
      'tool.called',
      'tool.result',
      'diff.proposed',
      'check.completed',
      'finding.raised',
      'proof.updated',
      'pr.opened',
      'task.blocked',
      'task.completed',
      'task.failed',
      'cost.updated',
      'log.message',
    ];

    for (const t of validTypes) {
      expect(ForgeEventTypeSchema.parse(t)).toBe(t);
    }

    expect(() => ForgeEventTypeSchema.parse('invalid.type')).toThrow();
  });

  it('validates a complete ForgeEvent envelope', () => {
    const event = {
      id: 'evt_123',
      type: 'cost.updated' as const,
      taskId: 'task_001',
      tenantId: 'tenant_abc',
      timestamp: new Date().toISOString(),
      payload: {
        taskId: 'task_001',
        cost: {
          promptTokens: 1000,
          completionTokens: 250,
          totalTokens: 1250,
          costUsd: 0.0075,
        },
      },
    };

    const parsed = ForgeEventSchema.parse(event);
    expect(parsed.id).toBe('evt_123');
    expect(parsed.type).toBe('cost.updated');

    const costPayload = CostUpdatedPayloadSchema.parse(parsed.payload);
    expect(costPayload.cost.totalTokens).toBe(1250);
  });

  it('validates approval requested and decided payloads', () => {
    const reqPayload = ApprovalRequestedPayloadSchema.parse({
      taskId: 'task_001',
      toolCallId: 'tc_1',
      toolName: 'run_command',
      arguments: { command: 'rm -rf dist' },
      riskClass: 'DESTRUCTIVE',
      message: 'Agent is requesting permission to delete dist folder',
    });
    expect(reqPayload.riskClass).toBe('DESTRUCTIVE');

    const decPayload = ApprovalDecidedPayloadSchema.parse({
      taskId: 'task_001',
      toolCallId: 'tc_1',
      decision: 'APPROVED',
      actor: 'lead_dev',
    });
    expect(decPayload.decision).toBe('APPROVED');
  });

  it('validates diff proposed payload', () => {
    const diff = DiffProposedPayloadSchema.parse({
      taskId: 'task_001',
      filePath: 'src/main.ts',
      newContent: 'console.log("updated");',
      patch: '--- a/src/main.ts\n+++ b/src/main.ts\n@@ -1 +1 @@\n-old\n+new',
    });
    expect(diff.filePath).toBe('src/main.ts');
  });
});

describe('JSON-RPC 2.0 Protocol & Helpers', () => {
  it('validates JSON-RPC 2.0 Request', () => {
    const request = {
      jsonrpc: '2.0' as const,
      id: 1,
      method: 'forge/task/start',
      params: { taskId: 'task_001' },
    };
    expect(JsonRpcRequestSchema.parse(request).id).toBe(1);
  });

  it('validates JSON-RPC 2.0 Response and Error', () => {
    const successRes = createSuccessResponse(42, { status: 'ok' });
    expect(JsonRpcResponseSchema.parse(successRes).result).toEqual({ status: 'ok' });

    const errRes = createErrorResponse(
      42,
      JsonRpcErrors.ApprovalRejected.code,
      JsonRpcErrors.ApprovalRejected.message
    );
    const parsedErr = JsonRpcResponseSchema.parse(errRes);
    expect(parsedErr.error?.code).toBe(-32000);
    expect(parsedErr.error?.message).toBe('Tool execution rejected by user');
  });

  it('creates JSON-RPC Notification for a ForgeEvent', () => {
    const event = {
      id: 'evt_999',
      type: 'log.message' as const,
      taskId: 'task_001',
      tenantId: 'tenant_abc',
      timestamp: new Date().toISOString(),
      payload: {
        taskId: 'task_001',
        level: 'info' as const,
        message: 'Running linter check',
        timestamp: new Date().toISOString(),
      },
    };

    const notif = createEventNotification(event);
    expect(notif.jsonrpc).toBe('2.0');
    expect(notif.method).toBe('forge/event/log.message');
    expect(notif.params.id).toBe('evt_999');

    expect(JsonRpcNotificationSchema.parse(notif).method).toBe('forge/event/log.message');
  });
});
