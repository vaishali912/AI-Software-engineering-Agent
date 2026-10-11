---
name: pull-request-review
description: "Review pull requests and code diffs comprehensively for correctness, architecture, security, performance, test coverage, and style. Use when preparing, reviewing, or summarizing PRs."
---

# Pull Request Review

This skill guides thorough, constructive, and actionable code reviews for pull requests and working branch diffs.

## When to Use
- Reviewing teammate PRs or preparing self-reviews before opening a PR.
- Automated PR code review bots and webhook event handlers.
- Pre-merge checks on git branches.

## Review Dimensions

### 1. Correctness & Logic
- Does the code fulfill the functional requirements?
- Are edge cases, null states, error scenarios, and async rejections handled properly?
- Are there off-by-one errors, infinite loops, unhandled promise rejections, or resource leaks?

### 2. Architecture & Design
- Does the change fit cleanly into the project's architecture?
- Are abstractions appropriate (neither over-engineered nor tangled)?
- Does it violate package boundaries or introduce circular dependencies?

### 3. Security & Safety
- Are external inputs sanitized and validated?
- Are secrets or sensitive data leaked into logs or code?
- Are authentication and authorization checks enforced?

### 4. Tests & Quality
- Are there tests covering the new behavior or bug fix?
- Do existing tests still pass?
- Does the code adhere to project formatting and lint standards?

## Review Comment Guidelines
- Categorize findings by severity: `[Blocking]`, `[Warning]`, `[Suggestion]`, `[Nitpick]`.
- Provide concrete suggestions or code snippets showing how to fix issues.
- Give positive feedback when encountering well-crafted code.
