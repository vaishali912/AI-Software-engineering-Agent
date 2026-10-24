/**
 * JSON-RPC 2.0 Schemas and Builders.
 *
 * Implements the lightweight bidirectional protocol connecting
 * Agent Core with CLI (Ink), VS Code extension, and Workspace UI.
 */

import { z } from 'zod';
import { ForgeEvent, ForgeEventSchema } from './events.js';

export const JsonRpcIdSchema = z.union([z.string(), z.number()]);
export type JsonRpcId = z.infer<typeof JsonRpcIdSchema>;

export const JsonRpcErrorPayloadSchema = z.object({
  code: z.number().int(),
  message: z.string(),
  data: z.unknown().optional(),
});
export type JsonRpcErrorPayload = z.infer<typeof JsonRpcErrorPayloadSchema>;

export const JsonRpcRequestSchema = z.object({
  jsonrpc: z.literal('2.0'),
  id: JsonRpcIdSchema,
  method: z.string().min(1),
  params: z.unknown().optional(),
});
export type JsonRpcRequest<T = unknown> = {
  jsonrpc: '2.0';
  id: string | number;
  method: string;
  params?: T;
};

export const JsonRpcResponseSchema = z.object({
  jsonrpc: z.literal('2.0'),
  id: JsonRpcIdSchema,
  result: z.unknown().optional(),
  error: JsonRpcErrorPayloadSchema.optional(),
});
export type JsonRpcResponse<T = unknown> = {
  jsonrpc: '2.0';
  id: string | number;
  result?: T;
  error?: JsonRpcErrorPayload;
};

export const JsonRpcNotificationSchema = z.object({
  jsonrpc: z.literal('2.0'),
  method: z.string().min(1),
  params: z.unknown().optional(),
});
export type JsonRpcNotification<T = unknown> = {
  jsonrpc: '2.0';
  method: string;
  params?: T;
};

export const JsonRpcMessageSchema = z.union([
  JsonRpcRequestSchema,
  JsonRpcResponseSchema,
  JsonRpcNotificationSchema,
]);
export type JsonRpcMessage = z.infer<typeof JsonRpcMessageSchema>;

/**
 * Standard and Forge-specific error codes
 */
export const JsonRpcErrors = {
  ParseError: { code: -32700, message: 'Parse error' },
  InvalidRequest: { code: -32600, message: 'Invalid Request' },
  MethodNotFound: { code: -32601, message: 'Method not found' },
  InvalidParams: { code: -32602, message: 'Invalid params' },
  InternalError: { code: -32603, message: 'Internal error' },
  ApprovalRejected: { code: -32000, message: 'Tool execution rejected by user' },
  PolicyViolation: { code: -32001, message: 'Action blocked by security policy' },
  BudgetExceeded: { code: -32002, message: 'Task token or cost budget exceeded' },
  SandboxError: { code: -32003, message: 'Sandbox environment error' },
} as const;

/**
 * Helper to build an event notification from a ForgeEvent
 */
export function createEventNotification(event: ForgeEvent): JsonRpcNotification<ForgeEvent> {
  ForgeEventSchema.parse(event);
  return {
    jsonrpc: '2.0',
    method: `forge/event/${event.type}`,
    params: event,
  };
}

/**
 * Helper to build a success JSON-RPC response
 */
export function createSuccessResponse<T>(id: string | number, result: T): JsonRpcResponse<T> {
  return {
    jsonrpc: '2.0',
    id,
    result,
  };
}

/**
 * Helper to build an error JSON-RPC response
 */
export function createErrorResponse(
  id: string | number,
  code: number,
  message: string,
  data?: unknown
): JsonRpcResponse {
  return {
    jsonrpc: '2.0',
    id,
    error: {
      code,
      message,
      data,
    },
  };
}
