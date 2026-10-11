/**
 * Safety module barrel exports.
 */

export { resolveSafePath, validatePaths } from './boundary.js';
export type { SafePathResult } from './boundary.js';
export { classifyCommandRisk, requiresAlwaysApproval, canAutoApprove } from './risk-classifier.js';
export { redactSecrets, containsSecrets } from './redactor.js';
export type { RedactionResult, RedactionFinding } from './redactor.js';
