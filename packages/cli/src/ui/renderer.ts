/**
 * CLI Terminal Renderer.
 *
 * Formats Forge events, streaming text, diffs, tool executions,
 * and handles interactive terminal approval prompts.
 */

import * as readline from 'node:readline';
import {
  ForgeEvent,
  ProtocolEventType,
  ApprovalDecision,
  CommandRisk,
} from '@forge/agent-core';

export class TerminalRenderer {
  /**
   * Render an incoming protocol event
   */
  renderEvent(event: ForgeEvent): void {
    switch (event.type) {
      case ProtocolEventType.Status:
        console.log(`\x1b[36mℹ [${event.phase || 'INFO'}]\x1b[0m ${event.message}`);
        break;

      case ProtocolEventType.Message:
        if (event.content) {
          process.stdout.write(event.content + '\n');
        }
        break;

      case ProtocolEventType.ToolCall:
        console.log(
          `\x1b[33m⚡ [TOOL]\x1b[0m ${event.toolName} ${JSON.stringify(event.args)}`
        );
        break;

      case ProtocolEventType.Diff:
        console.log(`\n\x1b[35m📝 [DIFF] ${event.filePath}\x1b[0m`);
        for (const hunk of event.hunks) {
          console.log(`@@ -${hunk.oldStart},${hunk.oldLines} +${hunk.newStart},${hunk.newLines} @@`);
          console.log(hunk.content);
        }
        break;

      case ProtocolEventType.Error:
        console.error(`\x1b[31m✖ [ERROR]\x1b[0m ${event.message}`);
        break;

      case ProtocolEventType.Done:
        console.log(`\n\x1b[32m✔ [COMPLETED]\x1b[0m ${event.result.summary}`);
        if (event.result.filesChanged.length > 0) {
          console.log(`  Modified files: ${event.result.filesChanged.join(', ')}`);
        }
        break;
    }
  }

  /**
   * Prompt user for approval in copilot mode (SAF-1)
   */
  async promptApproval(
    toolName: string,
    args: Record<string, unknown>,
    description: string,
    riskLevel?: CommandRisk
  ): Promise<ApprovalDecision> {
    const riskBadge = riskLevel ? `[\x1b[31mRisk: ${riskLevel}\x1b[0m] ` : '';
    console.log(`\n\x1b[33m⚠ Approval Required\x1b[0m ${riskBadge}${description}`);
    console.log(`  Tool: ${toolName}`);
    console.log(`  Args: ${JSON.stringify(args, null, 2)}`);

    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });

    return new Promise((resolve) => {
      rl.question(
        '\x1b[1mDo you approve this action? (y = yes, n = no, a = all for this pattern): \x1b[0m',
        (answer) => {
          rl.close();
          const clean = answer.trim().toLowerCase();
          if (clean === 'y' || clean === 'yes') {
            resolve(ApprovalDecision.Approved);
          } else if (clean === 'a' || clean === 'all') {
            resolve(ApprovalDecision.ApprovedAll);
          } else {
            resolve(ApprovalDecision.Rejected);
          }
        }
      );
    });
  }
}
