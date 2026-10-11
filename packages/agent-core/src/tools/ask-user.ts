/**
 * ask_user tool — Prompt the user for input.
 *
 * Permission: Interaction (always allowed).
 * Maps to PRD Appendix A: ask_user.
 *
 * In the agent core, this emits an event that the client
 * (CLI, VS Code, etc.) handles to show the prompt.
 * The response comes back asynchronously.
 */

import type { ToolHandler } from './registry.js';
import { AskUserParams } from './schemas.js';

/**
 * The ask_user handler emits an event and resolves when the client
 * provides a response. The actual UI is handled by the client layer.
 *
 * For now, this returns a pending response — the agent loop
 * will handle the async user input flow.
 */
export const askUserHandler: ToolHandler = async (args, context) => {
  const parsed = AskUserParams.safeParse(args);
  if (!parsed.success) {
    return { success: false, output: '', error: `Invalid arguments: ${parsed.error.message}` };
  }

  const { question, options } = parsed.data;

  // Emit the question event for the client to handle
  context.emit('ask_user', { question, options });

  // In a real implementation, this would wait for the user response.
  // For now, we return the question as output, and the agent loop
  // will manage the response flow through the protocol.
  const output = options
    ? `Question: ${question}\nOptions: ${options.join(', ')}`
    : `Question: ${question}`;

  return {
    success: true,
    output: `(Waiting for user response)\n${output}`,
    metadata: { awaitingResponse: true },
  };
};
