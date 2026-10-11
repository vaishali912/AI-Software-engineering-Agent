---
name: regression-testing
description: "Design, run, and maintain regression testing suites. Use when making changes to critical codepaths, verifying that bug fixes prevent recurrence, or running automated checks across edge cases."
---

# Regression Testing

This skill guides the design, execution, and automation of regression testing suites to ensure that new code changes do not break existing functionality or reintroduce fixed defects.

## When to Use
- After fixing a bug: authoring a regression test that fails before the fix and passes after.
- Refactoring core libraries, database schemas, or protocol handlers.
- Pre-release validation and end-to-end verification.

## Workflow

### 1. Identify Blast Radius
- Determine which components, consumers, and downstream packages depend on the modified code.
- Inspect callers using search tools (`ripgrep`, language server references).
- Review existing test coverage for affected modules.

### 2. Formulate Regression Test Scenarios
- **Bug Reproduction Case**: Construct a test matching the exact conditions that triggered the bug.
- **Boundary & Null Cases**: Test empty inputs, maximum payload limits, timeout scenarios, malformed inputs.
- **Concurrent & Async Cases**: Test race conditions, cancellations, out-of-order responses.

### 3. Execution & Verification
- Run tests before applying the fix to confirm failure (Red).
- Apply the fix and run tests again to confirm success (Green).
- Execute the entire existing test suite (`npm test`, `pytest`, etc.) to verify zero unexpected regressions across unrelated features.
- Never declare completion without test evidence.
