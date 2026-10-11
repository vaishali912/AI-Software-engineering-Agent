/**
 * JSON-RPC 2.0 Protocol Messages & Forge Event Envelopes.
 *
 * Implements the lightweight bidirectional protocol connecting
 * Agent Core with CLI (Ink), VS Code extension, and test runners.
 */

import { ForgeEvent } from '../types.js';

export interface JsonRpcRequest<T = unknown> {
  jsonrpc: '2.0';
  id: string | number;
  method: string;
  params?: T;
}

export interface JsonRpcResponse<T = unknown> {
  jsonrpc: '2.0';
  id: string | number;
  result?: T;
  error?: {
    code: number;
    message: string;
    data?: unknown;
  };
}

export interface JsonRpcNotification<T = unknown> {
  jsonrpc: '2.0';
  method: string;
  params?: T;
}

export type JsonRpcMessage = JsonRpcRequest | JsonRpcResponse | JsonRpcNotification;

/**
 * Standard JSON-RPC error codes
 */
export const JsonRpcErrors = {
  ParseError: { code: -32700, message: 'Parse error' },
  InvalidRequest: { code: -32600, message: 'Invalid Request' },
  MethodNotFound: { code: -32601, message: 'Method not found' },
  InvalidParams: { code: -32602, message: 'Invalid params' },
  InternalError: { code: -32603, message: 'Internal error' },
  ApprovalRejected: { code: -32000, message: 'Tool execution rejected by user' },
};

/**
 * Helper to build an event notification from a ForgeEvent
 */
export function createEventNotification(event: ForgeEvent): JsonRpcNotification<ForgeEvent> {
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
