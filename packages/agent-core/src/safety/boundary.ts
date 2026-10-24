/**
 * Workspace boundary enforcement (SAF-3).
 *
 * No access outside the project root, and no access to credential
 * paths, without explicit approval.
 *
 * This is a core security control that all file-based tools must
 * use to resolve paths before any filesystem operation.
 */

import * as path from 'node:path';

/** Paths that are always blocked, even if inside the workspace */
const BLOCKED_PATHS = [
  '.ssh',
  '.gnupg',
  '.aws',
  '.gcloud',
  '.azure',
  '.config/gcloud',
  '.kube',
  '.docker',
  '.npmrc',
  '.pypirc',
  '.env',
  '.env.local',
  '.env.production',
];

/** Result of a path resolution attempt */
export type SafePathResult =
  | { safe: true; path: string; error: undefined }
  | { safe: false; path: string; error: string };

/**
 * Resolve a path to an absolute path within the workspace boundary.
 *
 * Returns a safe result if the path is within the workspace and not
 * in a blocked credential path. Returns an error otherwise.
 *
 * @param inputPath - The path to resolve (absolute or relative)
 * @param workspacePath - The workspace root directory
 */
export function resolveSafePath(inputPath: string, workspacePath: string): SafePathResult {
  // Normalize the workspace path
  const normalizedWorkspace = path.resolve(workspacePath);

  // Resolve the input path against the workspace
  const resolved = path.isAbsolute(inputPath)
    ? path.resolve(inputPath)
    : path.resolve(normalizedWorkspace, inputPath);

  // Normalize to handle .. and . segments
  const normalizedResolved = path.normalize(resolved);

  // Check workspace boundary
  if (!isWithinWorkspace(normalizedResolved, normalizedWorkspace)) {
    return {
      safe: false,
      path: normalizedResolved,
      error: `Path "${inputPath}" resolves to "${normalizedResolved}" which is outside the workspace boundary "${normalizedWorkspace}". Access denied.`,
    };
  }

  // Check blocked paths (at root or any nested depth)
  const relativePath = path.relative(normalizedWorkspace, normalizedResolved);
  const segments = relativePath.split(/[\\/]/);
  for (const blocked of BLOCKED_PATHS) {
    if (
      relativePath === blocked ||
      relativePath.startsWith(blocked + path.sep) ||
      segments.includes(blocked) ||
      segments.some(seg => seg === blocked || seg.startsWith(blocked + '.'))
    ) {
      return {
        safe: false,
        path: normalizedResolved,
        error: `Path "${inputPath}" accesses a restricted credential path (${blocked}). This requires explicit approval.`,
      };
    }
  }

  return { safe: true, path: normalizedResolved, error: undefined };
}

export function isPathWithinWorkspace(resolvedPath: string, workspacePath: string): boolean {
  return isWithinWorkspace(resolvedPath, workspacePath);
}

function isWithinWorkspace(resolvedPath: string, workspacePath: string): boolean {
  // On Windows, paths are case-insensitive
  const isWindows = process.platform === 'win32';

  const normalizedTarget = isWindows ? resolvedPath.toLowerCase() : resolvedPath;
  const normalizedWorkspace = isWindows ? workspacePath.toLowerCase() : workspacePath;

  // The path must start with the workspace path
  return (
    normalizedTarget === normalizedWorkspace ||
    normalizedTarget.startsWith(normalizedWorkspace + path.sep)
  );
}

/**
 * Validate that a list of paths are all within the workspace.
 * Returns the first invalid path, or null if all are valid.
 */
export function validatePaths(paths: string[], workspacePath: string): string | null {
  for (const p of paths) {
    const result = resolveSafePath(p, workspacePath);
    if (!result.safe) {
      return p;
    }
  }
  return null;
}
