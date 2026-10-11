/**
 * Tool Registry — manages registration, lookup, and execution of tools (AG-4).
 *
 * The registry enforces typed schemas, permission checks, and provides
 * hooks for the approval engine before tool execution.
 */

import { EventEmitter } from 'eventemitter3';
import type {
  ToolDefinition,
  ToolCallResult,
  ToolPermission,
  DefaultPolicy,
} from '../types.js';

/** Handler function that implements a tool's logic */
export type ToolHandler = (
  args: Record<string, unknown>,
  context: ToolExecutionContext,
) => Promise<ToolCallResult>;

/** Context passed to tool handlers during execution */
export interface ToolExecutionContext {
  /** Workspace root path */
  workspacePath: string;
  /** Signal for cancellation */
  abortSignal?: AbortSignal;
  /** Emit events during execution */
  emit: (event: string, data: unknown) => void;
}

/** Events emitted by the tool registry */
export interface ToolRegistryEvents {
  /** Before a tool executes (for approval engine) */
  'tool:before': (tool: ToolDefinition, args: Record<string, unknown>) => void;
  /** After a tool completes */
  'tool:after': (tool: ToolDefinition, result: ToolCallResult) => void;
  /** Tool execution error */
  'tool:error': (tool: ToolDefinition, error: Error) => void;
}

/** Registered tool entry — definition + handler */
interface RegisteredTool {
  definition: ToolDefinition;
  handler: ToolHandler;
}

/**
 * Central registry for all agent tools.
 *
 * Handles tool registration, lookup, validation, and orchestrates
 * execution through the approval pipeline.
 */
export class ToolRegistry extends EventEmitter<ToolRegistryEvents> {
  private tools: Map<string, RegisteredTool> = new Map();

  /**
   * Register a tool with its definition and handler.
   * @throws Error if a tool with the same name is already registered
   */
  register(definition: ToolDefinition, handler: ToolHandler): void {
    if (this.tools.has(definition.name)) {
      throw new Error(`Tool "${definition.name}" is already registered`);
    }
    this.tools.set(definition.name, { definition, handler });
  }

  /** Get a tool definition by name */
  getDefinition(name: string): ToolDefinition | undefined {
    return this.tools.get(name)?.definition;
  }

  /** Get all registered tool definitions (for model tool schemas) */
  getAllDefinitions(): ToolDefinition[] {
    return Array.from(this.tools.values()).map(t => t.definition);
  }

  /** Check if a tool is registered */
  has(name: string): boolean {
    return this.tools.has(name);
  }

  /** Get tool names grouped by permission class */
  getToolsByPermission(): Map<ToolPermission, string[]> {
    const result = new Map<ToolPermission, string[]>();
    for (const [name, { definition }] of this.tools) {
      const existing = result.get(definition.permission) ?? [];
      existing.push(name);
      result.set(definition.permission, existing);
    }
    return result;
  }

  /** Get the default policy for a tool */
  getPolicy(name: string): DefaultPolicy | undefined {
    return this.tools.get(name)?.definition.defaultPolicy;
  }

  /**
   * Execute a tool by name with the given arguments and context.
   *
   * Emits 'tool:before' for approval checks and 'tool:after' on completion.
   * The caller (agent loop) is responsible for handling approval gating
   * before calling execute.
   */
  async execute(
    name: string,
    args: Record<string, unknown>,
    context: ToolExecutionContext,
  ): Promise<ToolCallResult> {
    const registered = this.tools.get(name);
    if (!registered) {
      return {
        success: false,
        output: '',
        error: `Unknown tool: "${name}". Available tools: ${Array.from(this.tools.keys()).join(', ')}`,
      };
    }

    const { definition, handler } = registered;

    // Emit pre-execution event (approval engine listens here)
    this.emit('tool:before', definition, args);

    try {
      const result = await handler(args, context);
      this.emit('tool:after', definition, result);
      return result;
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      this.emit('tool:error', definition, error);
      return {
        success: false,
        output: '',
        error: `Tool "${name}" failed: ${error.message}`,
      };
    }
  }

  /** Convert all tool definitions to the format expected by model APIs */
  toModelTools(): Array<{
    type: 'function';
    function: {
      name: string;
      description: string;
      parameters: Record<string, unknown>;
    };
  }> {
    return this.getAllDefinitions().map(def => ({
      type: 'function' as const,
      function: {
        name: def.name,
        description: def.description,
        parameters: def.parameters as unknown as Record<string, unknown>,
      },
    }));
  }
}
