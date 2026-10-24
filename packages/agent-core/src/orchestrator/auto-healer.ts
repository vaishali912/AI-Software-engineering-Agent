/**
 * QA Auto-Healing Engine (Emergent Self-Correction Loop).
 *
 * Intercepts build, lint, and test failures, diagnoses root cause,
 * applies surgical patches, and re-verifies until clean (up to 3 iterations).
 */

import { ToolRegistry } from '../tools/registry.js';
import { ModelClient } from '../model/client.js';
import { CheckpointManager } from '../checkpointing/checkpoint.js';
import { RunId } from '../types.js';

export interface HealingResult {
  healed: boolean;
  attempts: number;
  patchesApplied: string[];
  finalOutput: string;
  error?: string;
}

export class AutoHealer {
  private toolRegistry: ToolRegistry;
  private modelClient: ModelClient;
  private checkpointManager: CheckpointManager;
  private workspacePath: string;

  constructor(options: {
    toolRegistry: ToolRegistry;
    modelClient: ModelClient;
    checkpointManager: CheckpointManager;
    workspacePath: string;
  }) {
    this.toolRegistry = options.toolRegistry;
    this.modelClient = options.modelClient;
    this.checkpointManager = options.checkpointManager;
    this.workspacePath = options.workspacePath;
  }

  /**
   * Run verification command and auto-heal if it fails
   */
  async verifyAndHeal(
    runId: RunId,
    command: string,
    maxAttempts = 3,
    onLog?: (msg: string) => void
  ): Promise<HealingResult> {
    const patchesApplied: string[] = [];
    let attempts = 0;

    while (attempts < maxAttempts) {
      attempts++;
      onLog?.(`[QA Verification] Running command (Attempt ${attempts}/${maxAttempts}): ${command}`);

      const execResult = await this.toolRegistry.execute(
        'run_command',
        { command },
        {
          workspacePath: this.workspacePath,
          emit: () => {},
        }
      );

      // If clean run, we are verified!
      if (execResult.success && !this.hasErrorIndicators(execResult.output)) {
        onLog?.(`[QA Verification] Clean build & test verification passed on attempt ${attempts}!`);
        return {
          healed: attempts > 1,
          attempts,
          patchesApplied,
          finalOutput: execResult.output,
        };
      }

      onLog?.(`[QA Auto-Healer] Error detected during verification! Analyzing compiler/test output...`);

      // Snapshot checkpoint before auto-healing patch
      await this.checkpointManager.createCheckpoint(
        runId,
        `Auto-healer checkpoint before attempt ${attempts + 1}`
      );

      // Parse error details
      const errorText = execResult.error || execResult.output;
      const parsedErrors = this.parseErrorOutput(errorText);

      onLog?.(`[QA Auto-Healer] Diagnosed failure: ${parsedErrors.summary}. Synthesizing surgical repair...`);

      // Ask model client for repair patch
      const repairPrompt = `The verification command "${command}" failed with the following error:
--- Error Output ---
${errorText.slice(0, 3000)}
--------------------

Diagnose the root cause following the systematic-debugging methodology.
Provide the necessary tool call to fix the defect (e.g. edit_file or create_file).`;

      const completion = await this.modelClient.complete({
        messages: [
          {
            role: 'system',
            content: 'You are the QA Auto-Healing engineer of Omega. Fix compiler, linter, and test errors surgically.',
          },
          { role: 'user', content: repairPrompt },
        ],
        tools: this.toolRegistry.getAllDefinitions(),
      });

      const assistantMsg = completion.message;
      if (!assistantMsg.toolCalls || assistantMsg.toolCalls.length === 0) {
        onLog?.(`[QA Auto-Healer] No automated patch proposed.`);
        break;
      }

      // Apply proposed patches
      for (const call of assistantMsg.toolCalls) {
        onLog?.(`[QA Auto-Healer] Applying surgical patch via ${call.name}...`);
        const args = JSON.parse(call.arguments || '{}');
        const patchRes = await this.toolRegistry.execute(call.name, args, {
          workspacePath: this.workspacePath,
          emit: () => {},
        });
        patchesApplied.push(`${call.name}: ${JSON.stringify(args.path || args.command || '')}`);
        if (!patchRes.success) {
          onLog?.(`[QA Auto-Healer] Patch application warning: ${patchRes.error}`);
        }
      }
    }

    return {
      healed: false,
      attempts,
      patchesApplied,
      finalOutput: 'Exceeded maximum auto-healing iterations without resolving all errors.',
      error: 'Max healing attempts reached',
    };
  }

  private hasErrorIndicators(output: string): boolean {
    const lower = output.toLowerCase();
    return (
      lower.includes('error ts') ||
      lower.includes('failed with error') ||
      lower.includes('test failed') ||
      lower.includes('syntaxerror')
    );
  }

  private parseErrorOutput(output: string): { summary: string; files: string[] } {
    const files: string[] = [];
    const tsMatch = output.match(/([a-zA-Z0-9_\-\\/.]+\.tsx?)\((\d+,\d+)\):\s*error/g);
    if (tsMatch) {
      files.push(...tsMatch);
      return { summary: `TypeScript compiler error in ${files.join(', ')}`, files };
    }

    const vitestMatch = output.match(/FAIL\s+([a-zA-Z0-9_\-\\/.]+\.test\.ts)/);
    if (vitestMatch) {
      return { summary: `Vitest test suite failure in ${vitestMatch[1]}`, files: [vitestMatch[1]] };
    }

    return { summary: output.slice(0, 140).replace(/\n/g, ' '), files };
  }
}
