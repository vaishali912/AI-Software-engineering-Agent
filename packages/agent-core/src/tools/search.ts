/**
 * search tool — Lexical search across files using ripgrep-style matching.
 *
 * Permission: Read (allowed inside workspace without approval).
 * Maps to PRD Appendix A: search (lexical).
 * Implements CTX-2 lexical search component.
 *
 * Uses Node.js native fs for portability; can be swapped to spawn
 * `rg` for performance in production.
 */

import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import type { ToolHandler } from './registry.js';
import { SearchParams } from './schemas.js';
import { resolveSafePath } from '../safety/boundary.js';

interface SearchMatch {
  file: string;
  line: number;
  content: string;
}

/** Check if a path matches a simple glob pattern */
function matchesGlob(filePath: string, pattern: string): boolean {
  // Simple glob matching — supports *, **, and ? patterns
  const regex = pattern
    .replace(/\*\*/g, '{{GLOBSTAR}}')
    .replace(/\*/g, '[^/]*')
    .replace(/\?/g, '.')
    .replace(/\{\{GLOBSTAR\}\}/g, '.*');
  return new RegExp(`^${regex}$`).test(filePath);
}

/** Default directories and files to exclude from search */
const DEFAULT_EXCLUDES = [
  'node_modules', '.git', 'dist', 'build', 'coverage',
  '.turbo', '.next', '__pycache__', '.venv', 'venv',
  '*.min.js', '*.min.css', '*.map', '*.lock',
];

async function searchDirectory(
  dir: string,
  query: RegExp,
  includes: string[],
  excludes: string[],
  maxResults: number,
  results: SearchMatch[],
  rootDir: string,
): Promise<void> {
  if (results.length >= maxResults) return;

  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return; // Skip directories we can't read
  }

  for (const entry of entries) {
    if (results.length >= maxResults) return;

    const fullPath = path.join(dir, entry.name);
    const relativePath = path.relative(rootDir, fullPath);

    // Check excludes
    if (excludes.some(pattern => matchesGlob(entry.name, pattern) || matchesGlob(relativePath, pattern))) {
      continue;
    }

    if (entry.isDirectory()) {
      await searchDirectory(fullPath, query, includes, excludes, maxResults, results, rootDir);
    } else if (entry.isFile()) {
      // Check includes (if specified)
      if (includes.length > 0 && !includes.some(p => matchesGlob(entry.name, p) || matchesGlob(relativePath, p))) {
        continue;
      }

      // Skip binary files (check by extension)
      const ext = path.extname(entry.name).toLowerCase();
      const binaryExts = ['.png', '.jpg', '.jpeg', '.gif', '.ico', '.woff', '.woff2', '.ttf', '.eot', '.exe', '.dll', '.so', '.dylib', '.zip', '.tar', '.gz'];
      if (binaryExts.includes(ext)) continue;

      try {
        const content = await fs.readFile(fullPath, 'utf-8');
        const lines = content.split('\n');

        for (let i = 0; i < lines.length; i++) {
          if (results.length >= maxResults) return;
          if (query.test(lines[i])) {
            results.push({
              file: relativePath,
              line: i + 1,
              content: lines[i].trim(),
            });
          }
          // Reset regex lastIndex for global flag
          query.lastIndex = 0;
        }
      } catch {
        // Skip files we can't read (binary, encoding issues, etc.)
      }
    }
  }
}

export const searchHandler: ToolHandler = async (args, context) => {
  const parsed = SearchParams.safeParse(args);
  if (!parsed.success) {
    return { success: false, output: '', error: `Invalid arguments: ${parsed.error.message}` };
  }

  const { query, path: searchPath, isRegex, caseSensitive, includes, excludes, maxResults } = parsed.data;
  const targetDir = searchPath
    ? resolveSafePath(searchPath, context.workspacePath)
    : { safe: true as const, path: context.workspacePath, error: undefined };

  if (!targetDir.safe) {
    return { success: false, output: '', error: targetDir.error };
  }

  try {
    const flags = caseSensitive ? 'g' : 'gi';
    const pattern = isRegex ? new RegExp(query, flags) : new RegExp(escapeRegex(query), flags);

    const results: SearchMatch[] = [];
    const allExcludes = [...DEFAULT_EXCLUDES, ...(excludes ?? [])];

    await searchDirectory(
      targetDir.path,
      pattern,
      includes ?? [],
      allExcludes,
      maxResults ?? 50,
      results,
      context.workspacePath,
    );

    if (results.length === 0) {
      return { success: true, output: `No matches found for "${query}"` };
    }

    // Group results by file
    const grouped = new Map<string, SearchMatch[]>();
    for (const match of results) {
      const existing = grouped.get(match.file) ?? [];
      existing.push(match);
      grouped.set(match.file, existing);
    }

    const lines: string[] = [`Found ${results.length} matches in ${grouped.size} files:`, ''];
    for (const [file, matches] of grouped) {
      lines.push(`📄 ${file}`);
      for (const match of matches) {
        lines.push(`  ${match.line}: ${match.content}`);
      }
      lines.push('');
    }

    return {
      success: true,
      output: lines.join('\n'),
      metadata: { totalMatches: results.length, fileCount: grouped.size },
    };
  } catch (err) {
    return { success: false, output: '', error: `Search failed: ${(err as Error).message}` };
  }
};

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
