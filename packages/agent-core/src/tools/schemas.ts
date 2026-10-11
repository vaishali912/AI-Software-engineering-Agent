/**
 * Tool schemas defined with Zod for runtime validation (AG-4).
 *
 * Each tool has a typed parameter schema and a permission class
 * that maps to the policy engine (Appendix A of the PRD).
 */

import { z } from 'zod';
import { ToolPermission, DefaultPolicy } from '../types.js';
import type { ToolDefinition, ToolParameterSchema } from '../types.js';

// ── Schema Helpers ───────────────────────────────────────────────────────────

/**
 * Convert a Zod schema to a JSON Schema-compatible ToolParameterSchema.
 * Simplified for the core tool parameter types we use.
 */
function zodToToolSchema(schema: z.ZodObject<z.ZodRawShape>): ToolParameterSchema {
  const shape = schema.shape;
  const properties: Record<string, { type: string; description: string; enum?: string[] }> = {};
  const required: string[] = [];

  for (const [key, value] of Object.entries(shape)) {
    const zodType = value as z.ZodTypeAny;
    const desc = zodType.description ?? '';

    // Unwrap optionals to find the base type
    let baseType: z.ZodTypeAny = zodType;
    let isOptional = false;
    if (baseType instanceof z.ZodOptional) {
      baseType = baseType.unwrap();
      isOptional = true;
    }
    if (baseType instanceof z.ZodDefault) {
      baseType = baseType.removeDefault();
      isOptional = true;
    }

    let type: string = 'string';
    let enumValues: string[] | undefined;

    if (baseType instanceof z.ZodString) type = 'string';
    else if (baseType instanceof z.ZodNumber) type = 'number';
    else if (baseType instanceof z.ZodBoolean) type = 'boolean';
    else if (baseType instanceof z.ZodArray) type = 'array';
    else if (baseType instanceof z.ZodEnum) {
      type = 'string';
      enumValues = baseType.options as string[];
    }

    properties[key] = { type, description: desc, ...(enumValues ? { enum: enumValues } : {}) };

    if (!isOptional) {
      required.push(key);
    }
  }

  return { type: 'object', properties, required } as ToolParameterSchema;
}

// ── Tool Parameter Schemas (Zod) ─────────────────────────────────────────────

export const ReadFileParams = z.object({
  path: z.string().describe('Absolute or workspace-relative path to the file to read'),
  startLine: z.number().optional().describe('Start line (1-indexed, inclusive)'),
  endLine: z.number().optional().describe('End line (1-indexed, inclusive)'),
});
export type ReadFileParams = z.infer<typeof ReadFileParams>;

export const ListDirParams = z.object({
  path: z.string().describe('Absolute or workspace-relative path to the directory'),
  recursive: z.boolean().optional().describe('Whether to list recursively').default(false),
  maxDepth: z.number().optional().describe('Maximum depth for recursive listing').default(3),
});
export type ListDirParams = z.infer<typeof ListDirParams>;

export const SearchParams = z.object({
  query: z.string().describe('Search query — text pattern or regex'),
  path: z.string().optional().describe('Directory to search in (defaults to workspace root)'),
  isRegex: z.boolean().optional().describe('Whether the query is a regex').default(false),
  caseSensitive: z.boolean().optional().describe('Whether the search is case-sensitive').default(false),
  includes: z.array(z.string()).optional().describe('Glob patterns to include'),
  excludes: z.array(z.string()).optional().describe('Glob patterns to exclude'),
  maxResults: z.number().optional().describe('Maximum results to return').default(50),
});
export type SearchParams = z.infer<typeof SearchParams>;

export const EditFileParams = z.object({
  path: z.string().describe('Path to the file to edit'),
  edits: z.array(z.object({
    oldText: z.string().describe('Exact text to find and replace'),
    newText: z.string().describe('Replacement text'),
  })).describe('List of search-and-replace edits to apply'),
});
export type EditFileParams = z.infer<typeof EditFileParams>;

export const CreateFileParams = z.object({
  path: z.string().describe('Path for the new file'),
  content: z.string().describe('Content to write to the file'),
  overwrite: z.boolean().optional().describe('Whether to overwrite if the file exists').default(false),
});
export type CreateFileParams = z.infer<typeof CreateFileParams>;

export const DeleteFileParams = z.object({
  path: z.string().describe('Path to the file to delete'),
});
export type DeleteFileParams = z.infer<typeof DeleteFileParams>;

export const RunCommandParams = z.object({
  command: z.string().describe('The shell command to execute'),
  cwd: z.string().optional().describe('Working directory (defaults to workspace root)'),
  timeout: z.number().optional().describe('Timeout in milliseconds').default(60_000),
});
export type RunCommandParams = z.infer<typeof RunCommandParams>;

export const GitStatusParams = z.object({});
export type GitStatusParams = z.infer<typeof GitStatusParams>;

export const GitDiffParams = z.object({
  staged: z.boolean().optional().describe('Show staged changes only').default(false),
  file: z.string().optional().describe('Show diff for a specific file'),
});
export type GitDiffParams = z.infer<typeof GitDiffParams>;

export const GitLogParams = z.object({
  maxCount: z.number().optional().describe('Maximum number of commits').default(20),
  file: z.string().optional().describe('Show log for a specific file'),
  oneline: z.boolean().optional().describe('One-line format').default(true),
});
export type GitLogParams = z.infer<typeof GitLogParams>;

export const AskUserParams = z.object({
  question: z.string().describe('The question to ask the user'),
  options: z.array(z.string()).optional().describe('Optional list of choices'),
});
export type AskUserParams = z.infer<typeof AskUserParams>;

export const FetchUrlParams = z.object({
  url: z.string().url().describe('The URL to fetch'),
  maxLength: z.number().optional().describe('Maximum response length in characters').default(50_000),
});
export type FetchUrlParams = z.infer<typeof FetchUrlParams>;

// ── Tool Definitions ─────────────────────────────────────────────────────────

/** All core tool definitions mapped from PRD Appendix A */
export const CORE_TOOLS: ToolDefinition[] = [
  {
    name: 'read_file',
    description: 'Read the contents of a file. Returns the file content with line numbers.',
    permission: ToolPermission.Read,
    defaultPolicy: DefaultPolicy.Allowed,
    parameters: zodToToolSchema(ReadFileParams),
  },
  {
    name: 'list_dir',
    description: 'List the contents of a directory, showing files and subdirectories.',
    permission: ToolPermission.Read,
    defaultPolicy: DefaultPolicy.Allowed,
    parameters: zodToToolSchema(ListDirParams),
  },
  {
    name: 'search',
    description: 'Search for text patterns across files using ripgrep. Returns matching lines with file paths and line numbers.',
    permission: ToolPermission.Read,
    defaultPolicy: DefaultPolicy.Allowed,
    parameters: zodToToolSchema(SearchParams),
  },
  {
    name: 'edit_file',
    description: 'Edit a file by applying one or more search-and-replace operations. Each edit specifies exact text to find and its replacement.',
    permission: ToolPermission.Write,
    defaultPolicy: DefaultPolicy.ApprovalRequired,
    parameters: zodToToolSchema(EditFileParams),
  },
  {
    name: 'create_file',
    description: 'Create a new file with the specified content. Will not overwrite existing files unless explicitly requested.',
    permission: ToolPermission.Write,
    defaultPolicy: DefaultPolicy.ApprovalRequired,
    parameters: zodToToolSchema(CreateFileParams),
  },
  {
    name: 'delete_file',
    description: 'Delete a file from the workspace.',
    permission: ToolPermission.Write,
    defaultPolicy: DefaultPolicy.ApprovalRequired,
    parameters: zodToToolSchema(DeleteFileParams),
  },
  {
    name: 'run_command',
    description: 'Execute a shell command in the workspace. Used for running tests, linters, builds, and other development commands.',
    permission: ToolPermission.BuildTest,
    defaultPolicy: DefaultPolicy.ApprovalRequired,
    parameters: zodToToolSchema(RunCommandParams),
  },
  {
    name: 'git_status',
    description: 'Show the working tree status (modified, staged, untracked files).',
    permission: ToolPermission.Read,
    defaultPolicy: DefaultPolicy.Allowed,
    parameters: zodToToolSchema(GitStatusParams),
  },
  {
    name: 'git_diff',
    description: 'Show changes in the working directory or staged area.',
    permission: ToolPermission.Read,
    defaultPolicy: DefaultPolicy.Allowed,
    parameters: zodToToolSchema(GitDiffParams),
  },
  {
    name: 'git_log',
    description: 'Show recent commit history.',
    permission: ToolPermission.Read,
    defaultPolicy: DefaultPolicy.Allowed,
    parameters: zodToToolSchema(GitLogParams),
  },
  {
    name: 'ask_user',
    description: 'Ask the user a question and wait for their response. Use when you need clarification or a decision.',
    permission: ToolPermission.Interaction,
    defaultPolicy: DefaultPolicy.Allowed,
    parameters: zodToToolSchema(AskUserParams),
  },
  {
    name: 'fetch_url',
    description: 'Fetch content from a URL. Returns the page content as text.',
    permission: ToolPermission.Network,
    defaultPolicy: DefaultPolicy.ApprovalRequired,
    parameters: zodToToolSchema(FetchUrlParams),
  },
];

/** Lookup a tool definition by name */
export function getToolDefinition(name: string): ToolDefinition | undefined {
  return CORE_TOOLS.find(t => t.name === name);
}
