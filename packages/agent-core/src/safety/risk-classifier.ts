/**
 * Command risk classifier (SAF-2).
 *
 * Classifies shell commands into risk levels:
 * - ReadOnly: information gathering commands
 * - BuildTest: compilation, testing, linting
 * - Mutating: file system changes, package installs
 * - Network: commands that access the network
 * - Destructive: irreversible operations
 *
 * The classification drives the approval policy:
 * - ReadOnly: auto-approved
 * - BuildTest: approval required
 * - Mutating: approval required
 * - Network: approval required
 * - Destructive: always prompt, admin-blockable
 */

import { CommandRisk } from '../types.js';

/** Patterns for read-only commands */
const READ_ONLY_PATTERNS = [
  /^(cat|head|tail|less|more|wc|sort|uniq|grep|egrep|fgrep|find|which|where|type|file|stat)\b/,
  /^(ls|dir|pwd|echo|printf|date|whoami|hostname|uname|env|printenv)\b/,
  /^git\s+(status|log|diff|show|blame|branch|tag|remote|stash\s+list)\b/,
  /^(node|python|ruby|go)\s+--version$/,
  /^(npm|yarn|pnpm)\s+(ls|list|info|view|outdated|audit)\b/,
  /^(tsc|eslint|prettier)\s+--version$/,
];

/** Patterns for build/test commands */
const BUILD_TEST_PATTERNS = [
  /^(npm|yarn|pnpm)\s+(test|run\s+test|run\s+lint|run\s+build|run\s+typecheck|run\s+check)\b/,
  /^(npx|pnpx)\s+(vitest|jest|mocha|pytest|tsc|eslint|prettier)\b/,
  /^(tsc|eslint|prettier|biome)\b/,
  /^(pytest|python\s+-m\s+pytest|go\s+test|cargo\s+test|dotnet\s+test|mvn\s+test|gradle\s+test)\b/,
  /^(make|cmake|cargo\s+build|go\s+build|dotnet\s+build|mvn\s+compile|gradle\s+build)\b/,
  /^(npm|yarn|pnpm)\s+run\s+(dev|start|serve)\b/,
];

/** Patterns for network-accessing commands */
const NETWORK_PATTERNS = [
  /^(curl|wget|fetch|http|https)\b/,
  /^(npm|yarn|pnpm)\s+(install|add|update|upgrade|publish)\b/,
  /^(pip|pip3)\s+install\b/,
  /^(docker\s+pull|docker\s+push|git\s+(clone|pull|push|fetch))\b/,
  /^(ssh|scp|rsync|ftp|sftp)\b/,
  /^(npx|pnpx)\s+/,
];

/** Patterns for destructive commands */
const DESTRUCTIVE_PATTERNS = [
  /^(rm|del|rmdir)\s+(-rf?|\/s|\/q|\*)/i,
  /^(rm|del)\s+/,
  /^(chmod|chown|chgrp)\s+/,
  /^(mkfs|fdisk|dd|format)\b/,
  /^(drop|truncate|delete\s+from)\b/i,
  /^git\s+(reset\s+--hard|clean\s+-fd|push\s+--force|rebase)\b/,
  /^(docker\s+(rm|rmi|system\s+prune)|kubectl\s+delete)\b/,
  /^(shutdown|reboot|init|systemctl\s+(stop|disable))\b/,
  /\|\s*(rm|del|xargs\s+rm)\b/,
  />\s*\/dev\/(sda|null)/,
];

/** Patterns for mutating commands */
const MUTATING_PATTERNS = [
  /^(mv|cp|mkdir|touch|rename)\b/,
  /^(sed|awk)\s+.*-i\b/,
  /^(git\s+(add|commit|merge|checkout|switch|stash\s+(push|pop|drop)))\b/,
  /^(docker\s+(build|run|compose))\b/,
  /^(npm|yarn|pnpm)\s+(init|create|link|unlink)\b/,
];

/**
 * Classify the risk level of a shell command (SAF-2).
 *
 * Checks patterns from most dangerous to least dangerous,
 * returning the highest matching risk level.
 */
export function classifyCommandRisk(command: string): CommandRisk {
  const trimmed = command.trim();

  // Check destructive first (highest risk)
  if (DESTRUCTIVE_PATTERNS.some(p => p.test(trimmed))) {
    return CommandRisk.Destructive;
  }

  // Check network access
  if (NETWORK_PATTERNS.some(p => p.test(trimmed))) {
    return CommandRisk.Network;
  }

  // Check mutating operations
  if (MUTATING_PATTERNS.some(p => p.test(trimmed))) {
    return CommandRisk.Mutating;
  }

  // Check build/test
  if (BUILD_TEST_PATTERNS.some(p => p.test(trimmed))) {
    return CommandRisk.BuildTest;
  }

  // Check read-only
  if (READ_ONLY_PATTERNS.some(p => p.test(trimmed))) {
    return CommandRisk.ReadOnly;
  }

  // Unknown commands default to mutating (require approval)
  return CommandRisk.Mutating;
}

/**
 * Check if a command should always require approval regardless of policy.
 * Destructive commands always require explicit approval (SAF-2).
 */
export function requiresAlwaysApproval(command: string): boolean {
  return classifyCommandRisk(command) === CommandRisk.Destructive;
}

/**
 * Check if a command can be auto-approved in permissive mode.
 * Only read-only commands can be auto-approved.
 */
export function canAutoApprove(command: string): boolean {
  return classifyCommandRisk(command) === CommandRisk.ReadOnly;
}
