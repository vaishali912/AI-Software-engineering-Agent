/**
 * Model client abstraction — provider-agnostic interface for LLM calls.
 *
 * Implements the gateway abstraction from PRD §9 with:
 * - Provider adapters (start with one, add fallback)
 * - Token/cost tracking per call
 * - Secret redaction before sending (SAF-4)
 * - Tiered routing (frontier, fast, fine-tuned)
 */

import { EventEmitter } from 'eventemitter3';
import type {
  CompletionRequest,
  CompletionResponse,
  ModelCall,
  ModelTier,
} from '../types.js';
import { redactSecrets } from '../safety/redactor.js';
import { v4 as uuid } from 'uuid';

// ── Provider Interface ───────────────────────────────────────────────────────

/** Interface that each model provider must implement */
export interface ModelProvider {
  /** Provider name (e.g., 'anthropic', 'openai', 'google') */
  name: string;
  /** Complete a chat request */
  complete(request: CompletionRequest): Promise<CompletionResponse>;
  /** Stream a chat completion */
  stream?(request: CompletionRequest): AsyncIterable<StreamChunk>;
  /** Check if the provider is available */
  isAvailable(): Promise<boolean>;
}

/** A chunk from a streaming completion */
export interface StreamChunk {
  type: 'content' | 'tool_call' | 'done';
  content?: string;
  toolCall?: {
    id: string;
    name: string;
    arguments: string;
  };
  finishReason?: string;
  usage?: {
    inputTokens: number;
    outputTokens: number;
  };
}

/** Model client events */
export interface ModelClientEvents {
  'call:start': (request: CompletionRequest) => void;
  'call:complete': (call: ModelCall) => void;
  'call:error': (error: Error) => void;
  'call:stream': (chunk: StreamChunk) => void;
}

// ── Model Client Configuration ───────────────────────────────────────────────

/** Configuration for the model client */
export interface ModelClientConfig {
  /** Primary provider */
  provider: ModelProvider;
  /** Fallback provider (used if primary fails) */
  fallbackProvider?: ModelProvider;
  /** Default model for each tier */
  tierModels?: Partial<Record<ModelTier, string>>;
  /** Whether to redact secrets from messages before sending */
  redactSecrets?: boolean;
  /** Maximum retries on transient failures */
  maxRetries?: number;
}

// ── Model Client ─────────────────────────────────────────────────────────────

/**
 * Provider-agnostic model client that handles routing, retries,
 * fallbacks, secret redaction, and call tracking.
 */
export class ModelClient extends EventEmitter<ModelClientEvents> {
  private config: ModelClientConfig;
  private callHistory: ModelCall[] = [];
  private totalCost: number = 0;

  constructor(config: ModelClientConfig) {
    super();
    this.config = {
      redactSecrets: true,
      maxRetries: 2,
      ...config,
    };
  }

  /**
   * Send a completion request to the model.
   *
   * Handles:
   * 1. Secret redaction (SAF-4)
   * 2. Tier-based model selection
   * 3. Retry on transient failures
   * 4. Fallback to secondary provider
   * 5. Cost and token tracking
   */
  async complete(request: CompletionRequest): Promise<CompletionResponse> {
    // Redact secrets from messages before sending
    const sanitizedRequest = this.config.redactSecrets
      ? this.sanitizeRequest(request)
      : request;

    this.emit('call:start', sanitizedRequest);
    const startTime = Date.now();

    // Try primary provider with retries
    let lastError: Error | undefined;
    for (let attempt = 0; attempt <= (this.config.maxRetries ?? 2); attempt++) {
      try {
        const response = await this.config.provider.complete(sanitizedRequest);
        const call = this.recordCall(sanitizedRequest, response, startTime);
        this.emit('call:complete', call);
        return response;
      } catch (err) {
        lastError = err instanceof Error ? err : new Error(String(err));

        // Don't retry on non-transient errors
        if (isNonTransient(lastError)) break;

        // Wait before retry (exponential backoff)
        if (attempt < (this.config.maxRetries ?? 2)) {
          await sleep(Math.pow(2, attempt) * 1000);
        }
      }
    }

    // Try fallback provider
    if (this.config.fallbackProvider) {
      try {
        const response = await this.config.fallbackProvider.complete(sanitizedRequest);
        const call = this.recordCall(sanitizedRequest, response, startTime);
        this.emit('call:complete', call);
        return response;
      } catch (err) {
        lastError = err instanceof Error ? err : new Error(String(err));
      }
    }

    this.emit('call:error', lastError ?? new Error('Unknown error'));
    throw lastError ?? new Error('All model providers failed');
  }

  /** Get the total cost of all calls in this client's lifetime */
  getTotalCost(): number {
    return this.totalCost;
  }

  /** Get total tokens used */
  getTotalTokens(): { input: number; output: number } {
    return this.callHistory.reduce(
      (acc, call) => ({
        input: acc.input + call.inputTokens,
        output: acc.output + call.outputTokens,
      }),
      { input: 0, output: 0 },
    );
  }

  /** Get call history */
  getCallHistory(): ModelCall[] {
    return [...this.callHistory];
  }

  /** Check if we've exceeded a cost budget */
  isOverBudget(maxCostUsd: number): boolean {
    return this.totalCost >= maxCostUsd;
  }

  // ── Private Helpers ──────────────────────────────────────────────────────

  private sanitizeRequest(request: CompletionRequest): CompletionRequest {
    return {
      ...request,
      messages: request.messages.map(msg => ({
        ...msg,
        content: redactSecrets(msg.content).text,
      })),
    };
  }

  private recordCall(
    request: CompletionRequest,
    response: CompletionResponse,
    startTime: number,
  ): ModelCall {
    const call: ModelCall = {
      id: uuid(),
      stepId: '' as import('../types.js').StepId,
      model: response.model,
      tier: request.tier ?? ('frontier' as ModelTier),
      inputTokens: response.usage.inputTokens,
      outputTokens: response.usage.outputTokens,
      cost: estimateCost(response.model, response.usage.inputTokens, response.usage.outputTokens),
      latencyMs: Date.now() - startTime,
      cachedTokens: response.usage.cachedTokens,
      timestamp: new Date(),
    };

    this.callHistory.push(call);
    this.totalCost += call.cost;

    return call;
  }
}

// ── Utilities ────────────────────────────────────────────────────────────────

function isNonTransient(error: Error): boolean {
  const message = error.message.toLowerCase();
  return (
    message.includes('authentication') ||
    message.includes('invalid api key') ||
    message.includes('unauthorized') ||
    message.includes('forbidden') ||
    message.includes('invalid_request')
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/** Very rough cost estimation — should be updated with actual provider pricing */
function estimateCost(model: string, inputTokens: number, outputTokens: number): number {
  // Default pricing tiers (USD per 1M tokens)
  const pricing: Record<string, { input: number; output: number }> = {
    default: { input: 3, output: 15 },
    fast: { input: 0.25, output: 1.25 },
  };

  const tier = model.includes('fast') || model.includes('mini') || model.includes('haiku')
    ? pricing.fast
    : pricing.default;

  return (inputTokens * tier.input + outputTokens * tier.output) / 1_000_000;
}
