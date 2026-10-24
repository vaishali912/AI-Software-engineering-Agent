/**
 * Run Command — Executes a task using the Agent Loop.
 */

import {
  AgentLoop,
  createToolRegistry,
  ApprovalEngine,
  CheckpointManager,
  ContextEngine,
  SessionManager,
  ModelClient,
  ModelProvider,
  CompletionRequest,
  CompletionResponse,
} from '@forge/agent-core';
import { TerminalRenderer } from '../ui/renderer.js';

/**
 * Fallback or configured provider
 */
class LocalMockProvider implements ModelProvider {
  name = 'local-cli-provider';

  async isAvailable(): Promise<boolean> {
    return true;
  }

  async complete(request: CompletionRequest): Promise<CompletionResponse> {
    const lastUserMessage = [...request.messages].reverse().find(m => m.role === 'user');
    const prompt = lastUserMessage?.content ?? '';

    return {
      message: {
        role: 'assistant',
        content: `I analyzed the repository for your request: "${prompt.slice(0, 80)}...". All checks and tools are aligned.`,
      },
      usage: {
        inputTokens: 150,
        outputTokens: 40,
      },
      model: 'omega-default-model',
      finishReason: 'stop',
    };
  }
}

export async function executeRunCommand(
  task: string,
  options: { workspace?: string; files?: string[] }
): Promise<void> {
  const workspacePath = options.workspace || process.cwd();
  const renderer = new TerminalRenderer();

  console.log(`\x1b[1m\x1b[34mOmega AI Engineering Agent\x1b[0m v0.1.0`);
  console.log(`Workspace: ${workspacePath}\n`);

  const toolRegistry = createToolRegistry();
  const approvalEngine = new ApprovalEngine({ mode: 'copilot' });
  const checkpointManager = new CheckpointManager({ workspacePath });
  const contextEngine = new ContextEngine({ workspacePath });
  const sessionManager = new SessionManager(workspacePath);
  const modelClient = new ModelClient({ provider: new LocalMockProvider() });

  // Connect approval engine to terminal prompt
  approvalEngine.on('approval:request', async (req) => {
    const decision = await renderer.promptApproval(
      req.toolName,
      req.args,
      req.description,
      req.riskLevel
    );
    req.resolve(decision);
  });

  const agentLoop = new AgentLoop({
    workspacePath,
    modelClient,
    toolRegistry,
    approvalEngine,
    checkpointManager,
    contextEngine,
    sessionManager,
  });

  agentLoop.on('event', (evt) => {
    renderer.renderEvent(evt);
  });

  await agentLoop.executeTask(task, options.files || []);
}
