/**
 * Token Budgeter for Context Engine.
 *
 * Manages token allocations across system instructions, project rules,
 * conversation history, gathered repository context, and tool results.
 */

export interface TokenBudget {
  maxContextTokens: number;
  reservedOutputTokens: number;
  rulesBudget: number;
  historyBudget: number;
  workspaceContextBudget: number;
}

export const DEFAULT_BUDGET: TokenBudget = {
  maxContextTokens: 128_000,
  reservedOutputTokens: 4_096,
  rulesBudget: 4_000,
  historyBudget: 32_000,
  workspaceContextBudget: 64_000,
};

export class TokenBudgeter {
  private budget: TokenBudget;

  constructor(customBudget?: Partial<TokenBudget>) {
    this.budget = { ...DEFAULT_BUDGET, ...customBudget };
  }

  /**
   * Fast token estimation (roughly 4 characters per token for English & code)
   */
  estimateTokens(text: string): number {
    if (!text) return 0;
    return Math.ceil(text.length / 3.8);
  }

  /**
   * Truncate text to stay within token allocation
   */
  truncateToTokens(text: string, maxTokens: number): string {
    const estimated = this.estimateTokens(text);
    if (estimated <= maxTokens) return text;

    const maxChars = Math.floor(maxTokens * 3.8);
    return text.slice(0, maxChars) + `\n\n... [Truncated: exceeded ${maxTokens} token budget]`;
  }

  getBudget(): TokenBudget {
    return { ...this.budget };
  }
}
