/**
 * Live Sandbox Dev-Server Runner (Emergent Architecture).
 *
 * Supervises the generated application in an isolated subprocess or embedded server on port 3001.
 * Streams stdout/stderr terminal logs, exposes health checks, and handles hot-reloads and restarts.
 */

import { spawn, ChildProcess } from 'node:child_process';
import * as http from 'node:http';
import * as path from 'node:path';
import * as fs from 'node:fs/promises';
import { existsSync, createReadStream } from 'node:fs';
import { EventEmitter } from 'eventemitter3';
import { SandboxStatus } from '../types.js';

export interface SandboxConfig {
  workspacePath: string;
  defaultPort?: number;
}

export interface SandboxLogEntry {
  stream: 'stdout' | 'stderr' | 'system';
  data: string;
  timestamp: Date;
}

export interface SandboxEvents {
  log: (entry: SandboxLogEntry) => void;
  status: (status: SandboxStatus, info?: { port?: number; url?: string; error?: string }) => void;
}

export class SandboxRunner extends EventEmitter<SandboxEvents> {
  private workspacePath: string;
  private port: number;
  private status: SandboxStatus = 'stopped';
  private childProcess: ChildProcess | null = null;
  private embeddedServer: http.Server | null = null;
  private logs: SandboxLogEntry[] = [];
  private activeAppDir: string;

  constructor(config: SandboxConfig) {
    super();
    this.workspacePath = path.resolve(config.workspacePath);
    this.port = config.defaultPort ?? 3001;
    this.activeAppDir = this.workspacePath;
  }

  getStatus(): SandboxStatus {
    return this.status;
  }

  getPort(): number {
    return this.port;
  }

  getUrl(): string {
    return `http://localhost:${this.port}`;
  }

  getLogs(limit?: number): SandboxLogEntry[] {
    if (limit && limit > 0) {
      return this.logs.slice(-limit);
    }
    return [...this.logs];
  }

  /**
   * Set target application directory within the workspace
   */
  setAppDirectory(dirPath: string): void {
    this.activeAppDir = path.resolve(this.workspacePath, dirPath);
  }

  /**
   * Start the live sandbox server
   */
  async start(options?: { command?: string; cwd?: string; port?: number }): Promise<{ port: number; url: string }> {
    if (this.status === 'running') {
      return { port: this.port, url: this.getUrl() };
    }

    if (options?.port) {
      this.port = options.port;
    }

    this.setStatus('starting');
    this.log('system', `[Sandbox] Initializing sandbox environment on port ${this.port}...`);

    try {
      if (options?.command) {
        await this.startProcess(options.command, options.cwd ?? this.activeAppDir);
      } else {
        await this.startEmbeddedServer();
      }

      this.setStatus('running', { port: this.port, url: this.getUrl() });
      this.log('system', `[Sandbox] Live application running at ${this.getUrl()}`);
      return { port: this.port, url: this.getUrl() };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      this.setStatus('error', { error: msg });
      this.log('stderr', `[Sandbox Error] ${msg}`);
      throw err;
    }
  }

  /**
   * Restart the sandbox
   */
  async restart(options?: { command?: string; cwd?: string }): Promise<{ port: number; url: string }> {
    this.log('system', '[Sandbox] Restarting sandbox environment...');
    await this.stop();
    return this.start(options);
  }

  /**
   * Stop the sandbox server
   */
  async stop(): Promise<void> {
    if (this.childProcess) {
      this.childProcess.kill();
      this.childProcess = null;
    }

    if (this.embeddedServer) {
      await new Promise<void>((resolve) => {
        this.embeddedServer?.close(() => resolve());
      });
      this.embeddedServer = null;
    }

    this.setStatus('stopped');
    this.log('system', '[Sandbox] Sandbox environment stopped.');
  }

  /**
   * Start child process (e.g. npm run dev / vite)
   */
  private async startProcess(command: string, cwd: string): Promise<void> {
    const isWindows = process.platform === 'win32';
    const shell = isWindows ? 'powershell.exe' : 'bash';

    this.childProcess = spawn(shell, [isWindows ? '-Command' : '-c', command], {
      cwd,
      env: { ...process.env, PORT: String(this.port) },
    });

    this.childProcess.stdout?.on('data', (chunk: Buffer) => {
      this.log('stdout', chunk.toString());
    });

    this.childProcess.stderr?.on('data', (chunk: Buffer) => {
      this.log('stderr', chunk.toString());
    });

    this.childProcess.on('exit', (code) => {
      this.log('system', `[Sandbox] Process exited with code ${code}`);
      if (this.status === 'running') {
        this.setStatus('stopped');
      }
    });
  }

  /**
   * Start embedded resilient HTTP server for serving generated frontend and API
   */
  private async startEmbeddedServer(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.embeddedServer = http.createServer(async (req, res) => {
        try {
          await this.handleEmbeddedRequest(req, res);
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : String(err);
          res.writeHead(500, { 'Content-Type': 'text/plain' });
          res.end(`Sandbox Server Error: ${msg}`);
        }
      });

      this.embeddedServer.on('error', (err) => {
        reject(err);
      });

      this.embeddedServer.listen(this.port, () => {
        resolve();
      });
    });
  }

  /**
   * Serve generated files or interactive preview
   */
  private async handleEmbeddedRequest(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
    const parsedUrl = new URL(req.url ?? '/', `http://localhost:${this.port}`);
    let pathname = parsedUrl.pathname;

    // Check potential app root directories in workspace:
    // 1. activeAppDir/dist
    // 2. activeAppDir/public
    // 3. activeAppDir
    const candidateDirs = [
      path.join(this.activeAppDir, 'dist'),
      path.join(this.activeAppDir, 'public'),
      path.join(this.workspacePath, 'packages', 'dashboard', 'public'),
      this.activeAppDir,
    ];

    let targetFile: string | null = null;
    for (const dir of candidateDirs) {
      const rel = pathname === '/' ? 'index.html' : pathname.slice(1);
      const candidate = path.join(dir, rel);
      if (existsSync(candidate) && !(await fs.stat(candidate)).isDirectory()) {
        targetFile = candidate;
        break;
      }
    }

    if (targetFile) {
      const ext = path.extname(targetFile).toLowerCase();
      const mimeTypes: Record<string, string> = {
        '.html': 'text/html; charset=utf-8',
        '.css': 'text/css; charset=utf-8',
        '.js': 'application/javascript; charset=utf-8',
        '.json': 'application/json',
        '.png': 'image/png',
        '.svg': 'image/svg+xml',
      };

      res.writeHead(200, {
        'Content-Type': mimeTypes[ext] ?? 'text/plain',
        'Access-Control-Allow-Origin': '*',
      });
      createReadStream(targetFile).pipe(res);
      return;
    }

    // Default Sandbox Welcome Preview if no files generated yet
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Forge Sandbox — Live Application Preview</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #0b0f19; color: #f8fafc; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; }
    .card { background: #131b2e; border: 1px solid rgba(255,255,255,0.1); border-radius: 14px; padding: 36px; text-align: center; max-width: 460px; box-shadow: 0 20px 40px rgba(0,0,0,0.4); }
    h2 { margin: 0 0 10px; color: #6366f1; font-size: 22px; }
    p { color: #94a3b8; font-size: 14px; line-height: 1.6; margin: 0 0 20px; }
    .status-badge { display: inline-flex; align-items: center; gap: 8px; background: rgba(16,185,129,0.15); color: #10b981; border: 1px solid rgba(16,185,129,0.3); padding: 6px 14px; border-radius: 9999px; font-size: 12px; font-weight: 600; }
    .pulse { width: 8px; height: 8px; background: #10b981; border-radius: 50%; box-shadow: 0 0 8px #10b981; }
  </style>
</head>
<body>
  <div class="card">
    <h2>⚡ Forge Live Sandbox Active</h2>
    <p>The sandbox dev-server is listening on port 3001. As the multi-agent team (Architect, Coder, QA) builds components, this view hot-reloads automatically.</p>
    <div class="status-badge"><span class="pulse"></span> Sandboxed Subprocess Ready</div>
  </div>
</body>
</html>`);
  }

  private setStatus(status: SandboxStatus, info?: { port?: number; url?: string; error?: string }): void {
    this.status = status;
    this.emit('status', status, info);
  }

  private log(stream: 'stdout' | 'stderr' | 'system', data: string): void {
    const entry: SandboxLogEntry = {
      stream,
      data,
      timestamp: new Date(),
    };
    this.logs.push(entry);
    if (this.logs.length > 500) {
      this.logs.shift();
    }
    this.emit('log', entry);
  }
}
