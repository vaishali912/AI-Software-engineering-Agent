/**
 * Core type definitions for the Omega agent system.
 *
 * These types map directly to the PRD's data model (Appendix B)
 * and are shared across all packages.
 */

// ── Identifiers ──────────────────────────────────────────────────────────────

/** Branded string types for type-safe IDs */
export type OrgId = string & { readonly __brand: 'OrgId' };
export type UserId = string & { readonly __brand: 'UserId' };
export type SessionId = string & { readonly __brand: 'SessionId' };
export type RunId = string & { readonly __brand: 'RunId' };
export type StepId = string & { readonly __brand: 'StepId' };
export type ToolCallId = string & { readonly __brand: 'ToolCallId' };
export type CheckpointId = string & { readonly __brand: 'CheckpointId' };

// ── Enums ────────────────────────────────────────────────────────────────────

/** Organization membership roles (ENT-1) */
export enum MemberRole {
  Owner = 'owner',
  Admin = 'admin',
  Member = 'member',
  Auditor = 'auditor',
}

/** Run lifecycle status */
export enum RunStatus {
  Pending = 'pending',
  Running = 'running',
  WaitingApproval = 'waiting_approval',
  Completed = 'completed',
  Failed = 'failed',
  Cancelled = 'cancelled',
}

/** Step types within a run */
export enum StepType {
  Plan = 'plan',
  ContextGather = 'context_gather',
  Propose = 'propose',
  Approve = 'approve',
  Apply = 'apply',
  Verify = 'verify',
  Summarize = 'summarize',
}

/** Approval decisions (SAF-1) */
export enum ApprovalDecision {
  Approved = 'approved',
  Rejected = 'rejected',
  ApprovedAll = 'approved_all',
}

/** Tool permission classes from PRD Appendix A */
export enum ToolPermission {
  /** read_file, list_dir, search, symbol_lookup, git_status etc. */
  Read = 'read',
  /** edit_file, create_file, delete_file */
  Write = 'write',
  /** run_command (test, lint, build) */
  BuildTest = 'build_test',
  /** run_command (mutating, network, destructive) */
  HighRisk = 'high_risk',
  /** fetch_url */
  Network = 'network',
  /** ask_user */
  Interaction = 'interaction',
  /** mcp_* */
  McpServer = 'mcp_server',
}

/** Default policy per tool class (PRD Appendix A) */
export enum DefaultPolicy {
  Allowed = 'allowed',
  ApprovalRequired = 'approval_required',
  AlwaysPrompt = 'always_prompt',
  AdminBlockable = 'admin_blockable',
}

/** Command risk classification (SAF-2) */
export enum CommandRisk {
  ReadOnly = 'read_only',
  BuildTest = 'build_test',
  Mutating = 'mutating',
  Network = 'network',
  Destructive = 'destructive',
}

/** PR review finding severity (REV-3) */
export enum FindingSeverity {
  Blocker = 'blocker',
  Major = 'major',
  Minor = 'minor',
  Nit = 'nit',
}

/** PR review finding category (REV-3) */
export enum FindingCategory {
  Bug = 'bug',
  Security = 'security',
  Performance = 'performance',
  TestGap = 'test_gap',
  Style = 'style',
}

// ── Core Data Structures ─────────────────────────────────────────────────────

/** A single tool call within a step */
export interface ToolCall {
  id: ToolCallId;
  stepId: StepId;
  toolName: string;
  args: Record<string, unknown>;
  result?: ToolCallResult;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'approval_needed';
  startedAt?: Date;
  completedAt?: Date;
}

/** Result of a tool execution */
export interface ToolCallResult {
  success: boolean;
  output: string;
  error?: string;
  metadata?: Record<string, unknown>;
}

/** An approval decision on a tool call (SAF-1) */
export interface Approval {
  id: string;
  toolCallId: ToolCallId;
  decision: ApprovalDecision;
  actorId?: UserId;
  decidedAt: Date;
}

/** A checkpoint in the run (AG-3) */
export interface Checkpoint {
  id: CheckpointId;
  runId: RunId;
  /** Shadow git ref for undo */
  gitRef: string;
  description: string;
  createdAt: Date;
}

/** A step in the agent run */
export interface Step {
  id: StepId;
  runId: RunId;
  index: number;
  type: StepType;
  content: string;
  toolCalls: ToolCall[];
  approvals: Approval[];
  startedAt: Date;
  completedAt?: Date;
}

/** A complete agent run */
export interface Run {
  id: RunId;
  sessionId: SessionId;
  task: string;
  status: RunStatus;
  steps: Step[];
  checkpoints: Checkpoint[];
  result?: RunResult;
  config: RunConfig;
  startedAt: Date;
  completedAt?: Date;
}

/** Result of a completed run */
export interface RunResult {
  success: boolean;
  summary: string;
  filesChanged: string[];
  testsRun?: TestResult[];
  error?: string;
}

/** Test execution result */
export interface TestResult {
  file: string;
  passed: boolean;
  output: string;
  duration: number;
}

/** Configuration for a run (AG-1) */
export interface RunConfig {
  /** Maximum iterations before stopping */
  maxIterations: number;
  /** Maximum tokens per task */
  maxTokens: number;
  /** Maximum cost in dollars per task */
  maxCostUsd: number;
  /** Whether to auto-approve read-only tools */
  autoApproveReads: boolean;
  /** Workspace root path */
  workspacePath: string;
  /** Project rules file content (AG-5) */
  projectRules?: string;
}

/** A user session */
export interface Session {
  id: SessionId;
  userId?: UserId;
  orgId?: OrgId;
  workspacePath: string;
  runs: Run[];
  createdAt: Date;
  lastActiveAt: Date;
}

// ── Model Types ──────────────────────────────────────────────────────────────

/** Model tiers from PRD §9 */
export enum ModelTier {
  /** Frontier: planning, multi-file edits, debugging, review reasoning */
  Frontier = 'frontier',
  /** Fast: summaries, explanations, simple edits, sub-agent exploration */
  Fast = 'fast',
  /** Fine-tuned: routing, reranking, fast edit apply, commit text */
  FineTuned = 'fine_tuned',
}

/** A model call record for metering and tracing */
export interface ModelCall {
  id: string;
  stepId: StepId;
  model: string;
  tier: ModelTier;
  inputTokens: number;
  outputTokens: number;
  cost: number;
  latencyMs: number;
  cachedTokens?: number;
  timestamp: Date;
}

/** Message for model conversation */
export interface ModelMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
  name?: string;
  toolCallId?: string;
  toolCalls?: ModelToolCall[];
}

/** A tool call requested by the model */
export interface ModelToolCall {
  id: string;
  name: string;
  arguments: string;
}

/** Model completion request */
export interface CompletionRequest {
  messages: ModelMessage[];
  model?: string;
  tier?: ModelTier;
  temperature?: number;
  maxTokens?: number;
  tools?: ToolDefinition[];
  stream?: boolean;
}

/** Model completion response */
export interface CompletionResponse {
  message: ModelMessage;
  usage: {
    inputTokens: number;
    outputTokens: number;
    cachedTokens?: number;
  };
  model: string;
  finishReason: 'stop' | 'tool_calls' | 'length' | 'content_filter';
}

// ── Tool Types ───────────────────────────────────────────────────────────────

/** Tool definition with typed schema (AG-4) */
export interface ToolDefinition {
  name: string;
  description: string;
  permission: ToolPermission;
  defaultPolicy: DefaultPolicy;
  parameters: ToolParameterSchema;
}

/** JSON Schema-compatible tool parameter definition */
export interface ToolParameterSchema {
  type: 'object';
  properties: Record<string, ToolParameterProperty>;
  required?: string[];
}

/** Individual tool parameter property */
export interface ToolParameterProperty {
  type: 'string' | 'number' | 'boolean' | 'array' | 'object';
  description: string;
  enum?: string[];
  items?: ToolParameterProperty;
  default?: unknown;
}

// ── Protocol Types (JSON-RPC over stdio/WebSocket) ───────────────────────────

export enum ProtocolEventType {
  /** A text message from the agent */
  Message = 'message',
  /** Agent is making a tool call */
  ToolCall = 'tool_call',
  /** Agent needs approval for an action */
  ApprovalRequest = 'approval_request',
  /** A diff to display to the user */
  Diff = 'diff',
  /** Status update (thinking, searching, etc.) */
  Status = 'status',
  /** An error occurred */
  Error = 'error',
  /** Run completed */
  Done = 'done',
  /** Active subagent transition (orchestrator, architect, developer, qa) */
  SubagentTransition = 'subagent_transition',
  /** Hierarchical Task DAG update */
  TaskDagUpdate = 'task_dag_update',
  /** Real-time terminal/compiler logs from sandbox server */
  TerminalLog = 'terminal_log',
  /** Sandbox server status update */
  SandboxStatusChange = 'sandbox_status',
}

/** Base protocol event */
export interface ProtocolEvent {
  type: ProtocolEventType;
  runId: RunId;
  stepId?: StepId;
  timestamp: Date;
}

/** Text message event */
export interface MessageEvent extends ProtocolEvent {
  type: ProtocolEventType.Message;
  content: string;
  /** Whether this is a partial (streaming) message */
  partial: boolean;
}

/** Tool call event */
export interface ToolCallEvent extends ProtocolEvent {
  type: ProtocolEventType.ToolCall;
  toolCallId: ToolCallId;
  toolName: string;
  args: Record<string, unknown>;
  result?: ToolCallResult;
}

/** Approval request event (SAF-1) */
export interface ApprovalRequestEvent extends ProtocolEvent {
  type: ProtocolEventType.ApprovalRequest;
  toolCallId: ToolCallId;
  toolName: string;
  args: Record<string, unknown>;
  description: string;
  riskLevel: CommandRisk;
}

/** Diff display event (GEN-1) */
export interface DiffEvent extends ProtocolEvent {
  type: ProtocolEventType.Diff;
  filePath: string;
  hunks: DiffHunk[];
}

/** A diff hunk for per-hunk approval */
export interface DiffHunk {
  oldStart: number;
  oldLines: number;
  newStart: number;
  newLines: number;
  content: string;
  approved?: boolean;
}

/** Status update event */
export interface StatusEvent extends ProtocolEvent {
  type: ProtocolEventType.Status;
  message: string;
  phase: StepType;
}

/** Error event */
export interface ErrorEvent extends ProtocolEvent {
  type: ProtocolEventType.Error;
  message: string;
  code?: string;
  recoverable: boolean;
}

/** Done event */
export interface DoneEvent extends ProtocolEvent {
  type: ProtocolEventType.Done;
  result: RunResult;
}

// ── Emergent Multi-Agent & Sandbox Extensions ────────────────────────────────

/** Specialized Subagent Roles */
export type AgentRole = 'orchestrator' | 'architect' | 'developer' | 'qa';

/** A milestone node in the Task DAG */
export interface TaskDagNode {
  id: string;
  title: string;
  description: string;
  role: AgentRole;
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  dependencies: string[];
  verificationEvidence?: string;
  filesTargeted?: string[];
}

/** Complete hierarchical Task DAG plan */
export interface TaskDag {
  milestones: TaskDagNode[];
  activeMilestoneId?: string;
  progressPercent: number;
}

/** Sandbox execution status */
export type SandboxStatus = 'stopped' | 'starting' | 'running' | 'error' | 'rebuilding';

/** Subagent transition event */
export interface SubagentTransitionEvent extends ProtocolEvent {
  type: ProtocolEventType.SubagentTransition;
  fromRole?: AgentRole;
  toRole: AgentRole;
  reason: string;
  milestoneId?: string;
}

/** Task DAG update event */
export interface TaskDagUpdateEvent extends ProtocolEvent {
  type: ProtocolEventType.TaskDagUpdate;
  dag: TaskDag;
}

/** Terminal log event from live sandbox */
export interface TerminalLogEvent extends ProtocolEvent {
  type: ProtocolEventType.TerminalLog;
  stream: 'stdout' | 'stderr' | 'system';
  data: string;
}

/** Sandbox status update event */
export interface SandboxStatusEvent extends ProtocolEvent {
  type: ProtocolEventType.SandboxStatusChange;
  status: SandboxStatus;
  port?: number;
  url?: string;
  error?: string;
}

/** Union of all protocol events */
export type ForgeEvent =
  | MessageEvent
  | ToolCallEvent
  | ApprovalRequestEvent
  | DiffEvent
  | StatusEvent
  | ErrorEvent
  | DoneEvent
  | SubagentTransitionEvent
  | TaskDagUpdateEvent
  | TerminalLogEvent
  | SandboxStatusEvent;

// ── Audit Types (SAF-6, ENT-4) ──────────────────────────────────────────────

/** Immutable audit event */
export interface AuditEvent {
  id: string;
  orgId: OrgId;
  userId?: UserId;
  eventType: string;
  payload: Record<string, unknown>;
  createdAt: Date;
}

// ── Usage Metering (ENT-3) ───────────────────────────────────────────────────

/** Usage record for metering and billing */
export interface UsageRecord {
  orgId: OrgId;
  userId: UserId;
  model: string;
  inputTokens: number;
  outputTokens: number;
  cost: number;
  timestamp: Date;
}
