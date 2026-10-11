/**
 * Project Rules Loader (AG-5).
 *
 * Discovers and loads project-specific engineering rules, conventions,
 * and instructions into the agent's context.
 *
 * Supported files:
 * 1. AGENTS.md (project root)
 * 2. .agents/rules/*.md
 * 3. CLAUDE.md (fallback)
 * 4. .github/copilot-instructions.md (fallback)
 */

import * as path from 'node:path';
import * as fs from 'node:fs/promises';

export interface ProjectRuleFile {
  filePath: string;
  relativePath: string;
  content: string;
}

export class ProjectRulesLoader {
  private workspacePath: string;

  constructor(workspacePath: string) {
    this.workspacePath = path.resolve(workspacePath);
  }

  /**
   * Load all active project rules from workspace
   */
  async loadRules(): Promise<ProjectRuleFile[]> {
    const rules: ProjectRuleFile[] = [];

    // 1. Check AGENTS.md at root
    const agentsMdPath = path.join(this.workspacePath, 'AGENTS.md');
    try {
      const content = await fs.readFile(agentsMdPath, 'utf-8');
      rules.push({
        filePath: agentsMdPath,
        relativePath: 'AGENTS.md',
        content,
      });
    } catch {
      // File not present, continue
    }

    // 2. Check .agents/rules/*.md
    const agentsRulesDir = path.join(this.workspacePath, '.agents', 'rules');
    try {
      const entries = await fs.readdir(agentsRulesDir, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.isFile() && entry.name.endsWith('.md')) {
          const rulePath = path.join(agentsRulesDir, entry.name);
          const content = await fs.readFile(rulePath, 'utf-8');
          rules.push({
            filePath: rulePath,
            relativePath: path.join('.agents', 'rules', entry.name),
            content,
          });
        }
      }
    } catch {
      // Directory not present, continue
    }

    // 3. Fallback: CLAUDE.md
    if (rules.length === 0) {
      const claudeMdPath = path.join(this.workspacePath, 'CLAUDE.md');
      try {
        const content = await fs.readFile(claudeMdPath, 'utf-8');
        rules.push({
          filePath: claudeMdPath,
          relativePath: 'CLAUDE.md',
          content,
        });
      } catch {
        // File not present
      }
    }

    // 4. Fallback: .github/copilot-instructions.md
    const copilotPath = path.join(this.workspacePath, '.github', 'copilot-instructions.md');
    try {
      const content = await fs.readFile(copilotPath, 'utf-8');
      rules.push({
        filePath: copilotPath,
        relativePath: '.github/copilot-instructions.md',
        content,
      });
    } catch {
      // File not present
    }

    return rules;
  }

  /**
   * Combine all rules into a single prompt section
   */
  async getCombinedRulesPrompt(maxChars = 16000): Promise<string> {
    const rules = await this.loadRules();
    if (rules.length === 0) return '';

    let combined = '# Active Project Rules & Engineering Standards:\n\n';
    for (const rule of rules) {
      combined += `--- File: ${rule.relativePath} ---\n${rule.content}\n\n`;
    }

    if (combined.length > maxChars) {
      combined = combined.slice(0, maxChars) + '\n... [Remaining project rules truncated]';
    }

    return combined.trim();
  }
}
