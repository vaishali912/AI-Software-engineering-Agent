/**
 * Live HTTP & SSE Server for Forge Agent Core.
 *
 * Exposes a REST + Server-Sent Events API for live agent interaction,
 * real-time event streaming, approval gating, and dashboard serving.
 */

import * as http from 'node:http';
import * as path from 'node:path';
import * as fs from 'node:fs/promises';
import { existsSync, createReadStream } from 'node:fs';
import {
  ForgeEvent,
  ProtocolEventType,
  ApprovalDecision,
  CommandRisk,
  Run,
  CompletionRequest,
  CompletionResponse,
  ModelMessage,
} from '../types.js';
import { AgentLoop } from '../agent-loop.js';
import { ToolRegistry } from '../tools/registry.js';
import { ApprovalEngine, ApprovalRequest } from '../approval/engine.js';
import { CheckpointManager } from '../checkpointing/checkpoint.js';
import { ContextEngine } from '../context/engine.js';
import { SessionManager } from '../session/session.js';
import { ModelClient, ModelProvider } from '../model/client.js';

export interface LiveServerConfig {
  port?: number;
  workspacePath: string;
  staticDir?: string;
  modelProvider?: ModelProvider;
}

/**
 * Intelligent local provider for demonstration and offline live testing
 * when no cloud LLM API key is configured.
 */
class SmartLocalAgentProvider implements ModelProvider {
  name = 'smart-local-agent';

  constructor(_workspacePath: string) {}

  async isAvailable(): Promise<boolean> {
    return true;
  }

  async complete(request: CompletionRequest): Promise<CompletionResponse> {
    const lastUserMessage = [...request.messages].reverse().find((m: ModelMessage) => m.role === 'user');
    const prompt = (lastUserMessage?.content ?? '').toLowerCase();
    const toolMessages = request.messages.filter((m: ModelMessage) => m.role === 'tool');

    // If a tool just returned, produce final summary
    if (toolMessages.length > 0) {
      return {
        message: {
          role: 'assistant',
          content: `All actions executed and verified. The repository state has been inspected, instructions applied adhering to AGENTS.md standards, and checkpoints recorded.`,
        },
        usage: { inputTokens: 420, outputTokens: 85 },
        model: 'forge-local-frontier',
        finishReason: 'stop',
      };
    }

    // Determine initial tool action based on user intent
    if (prompt.includes('status') || prompt.includes('git')) {
      return {
        message: {
          role: 'assistant',
          content: 'Inspecting git repository status and branch working tree before making any modifications.',
          toolCalls: [
            {
              id: 'call_git_status',
              name: 'git_status',
              arguments: JSON.stringify({}),
            },
          ],
        },
        usage: { inputTokens: 250, outputTokens: 60 },
        model: 'forge-local-frontier',
        finishReason: 'tool_calls',
      };
    }

    if (prompt.includes('list') || prompt.includes('files') || prompt.includes('dir')) {
      return {
        message: {
          role: 'assistant',
          content: 'Exploring workspace directory tree to discover files and module layout.',
          toolCalls: [
            {
              id: 'call_list_dir',
              name: 'list_dir',
              arguments: JSON.stringify({ path: '.', recursive: false }),
            },
          ],
        },
        usage: { inputTokens: 210, outputTokens: 55 },
        model: 'forge-local-frontier',
        finishReason: 'tool_calls',
      };
    }

    if (prompt.includes('test') || prompt.includes('verify')) {
      return {
        message: {
          role: 'assistant',
          content: 'Running verification test suite to ensure no regressions.',
          toolCalls: [
            {
              id: 'call_run_test',
              name: 'run_command',
              arguments: JSON.stringify({ command: 'npm test' }),
            },
          ],
        },
        usage: { inputTokens: 280, outputTokens: 65 },
        model: 'forge-local-frontier',
        finishReason: 'tool_calls',
      };
    }

    // Default: inspect workspace files first
    return {
      message: {
        role: 'assistant',
        content: `I am analyzing the task: "${lastUserMessage?.content?.slice(0, 100)}". Inspecting workspace files first as required by AGENTS.md standards.`,
        toolCalls: [
          {
            id: 'call_list_dir_initial',
            name: 'list_dir',
            arguments: JSON.stringify({ path: '.', recursive: false }),
          },
        ],
      },
      usage: { inputTokens: 320, outputTokens: 80 },
      model: 'forge-local-frontier',
      finishReason: 'tool_calls',
    };
  }
}

export class LiveServer {
  private port: number;
  private workspacePath: string;
  private staticDir?: string;
  private server: http.Server | null = null;

  private toolRegistry: ToolRegistry;
  private approvalEngine: ApprovalEngine;
  private checkpointManager: CheckpointManager;
  private contextEngine: ContextEngine;
  private sessionManager: SessionManager;
  private modelClient: ModelClient;
  private agentLoop: AgentLoop;

  private activeRun: Run | null = null;
  private pendingApprovals: Map<string, ApprovalRequest> = new Map();
  private eventListeners: Set<(event: ForgeEvent) => void> = new Set();
  private recentEvents: ForgeEvent[] = [];

  constructor(config: LiveServerConfig) {
    this.port = config.port ?? 3000;
    this.workspacePath = path.resolve(config.workspacePath);
    this.staticDir = config.staticDir ? path.resolve(config.staticDir) : undefined;

    // Instantiate core modules
    this.toolRegistry = new ToolRegistry();
    this.approvalEngine = new ApprovalEngine({ mode: 'copilot' });
    this.checkpointManager = new CheckpointManager({ workspacePath: this.workspacePath });
    this.contextEngine = new ContextEngine({ workspacePath: this.workspacePath });
    this.sessionManager = new SessionManager(this.workspacePath);

    const provider = config.modelProvider ?? new SmartLocalAgentProvider(this.workspacePath);
    this.modelClient = new ModelClient({ provider });

    this.agentLoop = new AgentLoop({
      workspacePath: this.workspacePath,
      modelClient: this.modelClient,
      toolRegistry: this.toolRegistry,
      approvalEngine: this.approvalEngine,
      checkpointManager: this.checkpointManager,
      contextEngine: this.contextEngine,
      sessionManager: this.sessionManager,
    });

    // Wire approvals
    this.approvalEngine.on('approval:request', (request) => {
      this.pendingApprovals.set(request.id, request);
      const event: ForgeEvent = {
        type: ProtocolEventType.ApprovalRequest,
        runId: this.activeRun?.id as any,
        toolCallId: request.toolCallId,
        toolName: request.toolName,
        args: request.args,
        description: request.description,
        riskLevel: request.riskLevel ?? CommandRisk.Mutating,
        timestamp: new Date(),
      };
      this.broadcastEvent(event);
    });

    // Wire agent loop events
    this.agentLoop.on('event', (evt) => {
      this.broadcastEvent(evt);
    });
  }

  getToolRegistry(): ToolRegistry {
    return this.toolRegistry;
  }

  getApprovalEngine(): ApprovalEngine {
    return this.approvalEngine;
  }

  getCheckpointManager(): CheckpointManager {
    return this.checkpointManager;
  }

  /**
   * Start the HTTP server
   */
  async start(): Promise<number> {
    return new Promise((resolve, reject) => {
      this.server = http.createServer(async (req, res) => {
        try {
          await this.handleRequest(req, res);
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : String(err);
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: msg }));
        }
      });

      this.server.on('error', (err) => {
        reject(err);
      });

      this.server.listen(this.port, () => {
        resolve(this.port);
      });
    });
  }

  /**
   * Stop the HTTP server
   */
  async stop(): Promise<void> {
    return new Promise((resolve) => {
      if (this.server) {
        this.server.close(() => resolve());
      } else {
        resolve();
      }
    });
  }

  private broadcastEvent(event: ForgeEvent): void {
    this.recentEvents.push(event);
    if (this.recentEvents.length > 200) {
      this.recentEvents.shift();
    }
    for (const listener of this.eventListeners) {
      try {
        listener(event);
      } catch {
        // ignore listener errors
      }
    }
  }

  private async handleRequest(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
    const parsedUrl = new URL(req.url ?? '/', `http://localhost:${this.port}`);
    const pathname = parsedUrl.pathname;
    const method = req.method?.toUpperCase() ?? 'GET';

    // CORS headers
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS, PUT, DELETE');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

    if (method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    // ── API Routes ────────────────────────────────────────────────────────────

    // 1. Status / Overview
    if (pathname === '/api/status' && method === 'GET') {
      const skills = await this.listInstalledSkills();
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          status: 'online',
          version: '0.1.0',
          workspace: this.workspacePath,
          agentState: this.activeRun?.status ?? 'idle',
          activeSkillsCount: skills.length,
          activeToolsCount: this.toolRegistry.getAllDefinitions().length,
          pendingApprovalsCount: this.pendingApprovals.size,
        })
      );
      return;
    }

    // 2. Installed Skills List
    if (pathname === '/api/skills' && method === 'GET') {
      const skills = await this.listInstalledSkills();
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ skills }));
      return;
    }

    // 3. Registered Tools List
    if (pathname === '/api/tools' && method === 'GET') {
      const tools = this.toolRegistry.getAllDefinitions();
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ tools }));
      return;
    }

    // 4. Checkpoints
    if (pathname === '/api/checkpoints' && method === 'GET') {
      const session = this.sessionManager.getActiveSession();
      const allCheckpoints = session?.runs.flatMap(r => this.checkpointManager.getCheckpoints(r.id)) ?? [];
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ checkpoints: allCheckpoints }));
      return;
    }

    // 5. Checkpoint Restore / Undo
    if (pathname === '/api/checkpoints/undo' && method === 'POST') {
      const body = await this.readJsonBody(req);
      const session = this.sessionManager.getActiveSession();
      if (!session || session.runs.length === 0) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'No active session or runs' }));
        return;
      }

      const lastRun = session.runs[session.runs.length - 1];
      const ckpts = this.checkpointManager.getCheckpoints(lastRun.id);
      const target = body.checkpointId
        ? ckpts.find(c => c.id === body.checkpointId)
        : ckpts[ckpts.length - 1];

      if (!target) {
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Checkpoint not found' }));
        return;
      }

      await this.checkpointManager.restoreCheckpoint(target);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true, restored: target }));
      return;
    }

    // 6. Active Session & Runs
    if (pathname === '/api/session' && method === 'GET') {
      let session = this.sessionManager.getActiveSession();
      if (!session) {
        session = await this.sessionManager.createSession();
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ session }));
      return;
    }

    // 7. Start Agent Task Run
    if (pathname === '/api/runs' && method === 'POST') {
      const body = await this.readJsonBody(req);
      const task = body.task;
      const files = body.files ?? [];

      if (!task || typeof task !== 'string') {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Field "task" is required' }));
        return;
      }

      // Execute task in background
      (async () => {
        try {
          this.activeRun = await this.agentLoop.executeTask(task, files);
        } catch (err) {
          console.error('Agent execution error:', err);
        }
      })();

      res.writeHead(202, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ status: 'started', task }));
      return;
    }

    // 8. Server-Sent Events (SSE) Stream
    if (pathname === '/api/events' && method === 'GET') {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      });

      // Send initial history
      for (const pastEvent of this.recentEvents) {
        res.write(`data: ${JSON.stringify(pastEvent)}\n\n`);
      }

      const listener = (event: ForgeEvent) => {
        res.write(`data: ${JSON.stringify(event)}\n\n`);
      };

      this.eventListeners.add(listener);

      req.on('close', () => {
        this.eventListeners.delete(listener);
      });
      return;
    }

    // 9. Pending Approvals List
    if (pathname === '/api/approvals' && method === 'GET') {
      const list = Array.from(this.pendingApprovals.values()).map(req => ({
        id: req.id,
        toolCallId: req.toolCallId,
        toolName: req.toolName,
        args: req.args,
        description: req.description,
        riskLevel: req.riskLevel,
      }));
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ approvals: list }));
      return;
    }

    // 10. Submit Approval Decision
    if (pathname.startsWith('/api/approvals/') && pathname.endsWith('/decide') && method === 'POST') {
      const parts = pathname.split('/');
      const approvalId = parts[3];
      const body = await this.readJsonBody(req);
      const decision = body.decision as ApprovalDecision;

      const pending = this.pendingApprovals.get(approvalId);
      if (!pending) {
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: `Approval request ${approvalId} not found` }));
        return;
      }

      pending.resolve(decision);
      this.pendingApprovals.delete(approvalId);

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true, decision }));
      return;
    }

    // ── Static Dashboard Files ────────────────────────────────────────────────
    if (this.staticDir && existsSync(this.staticDir)) {
      let relativePath = pathname === '/' ? 'index.html' : pathname.slice(1);
      let filePath = path.join(this.staticDir, relativePath);

      if (!existsSync(filePath) || (await fs.stat(filePath)).isDirectory()) {
        filePath = path.join(this.staticDir, 'index.html');
      }

      if (existsSync(filePath)) {
        const ext = path.extname(filePath).toLowerCase();
        const contentTypes: Record<string, string> = {
          '.html': 'text/html; charset=utf-8',
          '.css': 'text/css; charset=utf-8',
          '.js': 'application/javascript; charset=utf-8',
          '.json': 'application/json',
          '.png': 'image/png',
          '.svg': 'image/svg+xml',
          '.ico': 'image/x-icon',
        };

        res.writeHead(200, { 'Content-Type': contentTypes[ext] ?? 'text/plain' });
        createReadStream(filePath).pipe(res);
        return;
      }
    }

    // 404 Fallback
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: `Not found: ${pathname}` }));
  }

  private async readJsonBody(req: http.IncomingMessage): Promise<any> {
    return new Promise((resolve) => {
      let body = '';
      req.on('data', chunk => {
        body += chunk.toString();
      });
      req.on('end', () => {
        try {
          resolve(body ? JSON.parse(body) : {});
        } catch {
          resolve({});
        }
      });
    });
  }

  private async listInstalledSkills(): Promise<Array<{ name: string; description: string }>> {
    const skillsDir = path.join(this.workspacePath, '.agents', 'skills');
    const results: Array<{ name: string; description: string }> = [];

    try {
      const entries = await fs.readdir(skillsDir, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.isDirectory()) {
          const skillFile = path.join(skillsDir, entry.name, 'SKILL.md');
          try {
            const content = await fs.readFile(skillFile, 'utf-8');
            // Extract description from frontmatter
            const descMatch = content.match(/description:\s*["']?([^"'\n\r]+)["']?/);
            results.push({
              name: entry.name,
              description: descMatch ? descMatch[1] : 'Antigravity software engineering skill',
            });
          } catch {
            results.push({ name: entry.name, description: 'Antigravity software engineering skill' });
          }
        }
      }
    } catch {
      // Return empty if directory not found
    }

    return results;
  }
}
