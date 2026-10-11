---
name: dependency-analysis
description: "Analyze, audit, and optimize project dependencies, package locks, peer dependencies, and vulnerability advisories. Use when adding libraries, resolving version conflicts, or trimming bundle size."
---

# Dependency Analysis

This skill guides the evaluation, selection, auditing, and maintenance of third-party libraries and internal monorepo packages.

## When to Use
- Deciding whether to introduce a new external library or implement in-house.
- Diagnosing peer-dependency conflicts, duplicate packages in lockfiles, or version mismatches.
- Auditing dependencies for security CVEs (`npm audit`, `pip check`, `cargo audit`).
- Optimizing bundle size, tree-shaking efficiency, or container image bloat.

## Evaluation Checklist for New Dependencies
Before adding any library (`npm install`, `pip install`, etc.):
1. **Utility vs Weight**: Can this be done in 20-50 lines of standard library code?
2. **Maintenance & Community**: Is the package actively maintained? Check commit cadence, open issues, and release history.
3. **Security & Supply Chain**: Does it pull transitive dependency trees with hundreds of untrusted packages? Are there known CVEs?
4. **License Compatibility**: Is the license compatible with the project (e.g. MIT, Apache-2.0, BSD vs copyleft GPL/AGPL)?
5. **Runtime Overhead**: Does it work in the target runtime (Node.js, Bun, Edge/Browser, Python 3.11+)?

## Remediation Workflow for Dependency Issues
- **Duplicate Versions in Monorepos**: Align version ranges across workspace `package.json` files and hoist dependencies.
- **Vulnerabilities**: Run security audit commands, upgrade affected packages to patched versions, or replace abandoned packages.
- **Lockfile Hygiene**: Never edit lockfiles manually. Use package manager commands (`npm install`, `pnpm install`, `yarn`) to regenerate deterministically.
