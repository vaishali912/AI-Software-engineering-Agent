/**
 * Context Engine (AG-5, BUG-3, REV-5).
 *
 * Coordinates project rules loading, file retrieval, ranking,
 * and prompt context assembly within strict token budgets.
 */

import * as path from 'node:path';
import * as fs from 'node:fs/promises';
import { ProjectRulesLoader } from './rules-loader.js';
import { TokenBudgeter } from './budgeter.js';
import { CodeChunker, CodeChunk } from './chunker.js';

export interface ContextItem {
  type: 'rule' | 'file' | 'search_match' | 'stack_trace' | 'diff';
  title: string;
  content: string;
  priority: number;
}

export interface ContextEngineConfig {
  workspacePath: string;
  maxContextTokens?: number;
}

export class ContextEngine {
  private workspacePath: string;
  private rulesLoader: ProjectRulesLoader;
  private budgeter: TokenBudgeter;
  private chunker: CodeChunker;

  constructor(config: ContextEngineConfig) {
    this.workspacePath = path.resolve(config.workspacePath);
    this.rulesLoader = new ProjectRulesLoader(this.workspacePath);
    this.budgeter = new TokenBudgeter({
      maxContextTokens: config.maxContextTokens ?? 128_000,
    });
    this.chunker = new CodeChunker();
  }

  /**
   * Build complete system prompt context including instructions and active project rules (AG-5)
   */
  async buildSystemContext(baseInstructions: string): Promise<string> {
    const rulesPrompt = await this.rulesLoader.getCombinedRulesPrompt(
      Math.floor(this.budgeter.getBudget().rulesBudget * 3.8)
    );

    const parts = [baseInstructions.trim()];

    if (rulesPrompt) {
      parts.push('\n\n' + rulesPrompt);
    }

    return parts.join('');
  }

  /**
   * Rank and assemble relevant code context for a task or bug report (BUG-3, REV-5)
   */
  async assembleTaskContext(
    _taskDescription: string,
    focusedFiles: string[] = []
  ): Promise<string> {
    const items: ContextItem[] = [];

    // 1. Read explicitly focused files
    for (const relPath of focusedFiles) {
      const fullPath = path.resolve(this.workspacePath, relPath);
      try {
        const content = await fs.readFile(fullPath, 'utf-8');
        items.push({
          type: 'file',
          title: `File: ${relPath}`,
          content,
          priority: 10,
        });
      } catch {
        // File may be new or deleted
      }
    }

    // 2. Format items respecting budget
    const maxChars = Math.floor(this.budgeter.getBudget().workspaceContextBudget * 3.8);
    let output = '';
    let currentLength = 0;

    // Sort by priority descending
    items.sort((a, b) => b.priority - a.priority);

    for (const item of items) {
      const itemBlock = `\n\n--- Context [${item.title}] ---\n${item.content}\n`;
      if (currentLength + itemBlock.length > maxChars) {
        const remainingChars = maxChars - currentLength;
        if (remainingChars > 100) {
          output += itemBlock.slice(0, remainingChars) + '\n... [Context truncated]';
        }
        break;
      }
      output += itemBlock;
      currentLength += itemBlock.length;
    }

    return output.trim();
  }

  /**
   * Chunk a file into indexed code chunks
   */
  chunkFile(filePath: string, content: string): CodeChunk[] {
    return this.chunker.chunkFile(filePath, content);
  }

  getBudgeter(): TokenBudgeter {
    return this.budgeter;
  }

  getRulesLoader(): ProjectRulesLoader {
    return this.rulesLoader;
  }
}
