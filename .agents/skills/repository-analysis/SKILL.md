---
name: repository-analysis
description: "Perform comprehensive repository discovery and structure analysis. Use when onboarding to a new codebase, diagnosing project architecture, mapping directory structures, or identifying key entry points, build configs, and frameworks."
---

# Repository Analysis

This skill guides deep exploration, structural discovery, and mental model building for any software repository before making modifications.

## When to Use
- First time interacting with an unfamiliar repository or monorepo workspace.
- Assessing project health, module boundaries, entry points, and dependency graphs.
- Evaluating framework conventions, build systems, test setups, and CI pipelines.

## Step-by-Step Procedure

### 1. Identify Project Root & Workspace Layout
- Run directory listing on project root (`list_dir`).
- Look for configuration files that identify project type:
  - **Node/TypeScript**: `package.json`, `pnpm-workspace.yaml`, `turbo.json`, `lerna.json`, `tsconfig.json`
  - **Python**: `pyproject.toml`, `setup.py`, `Pipfile`, `requirements.txt`, `poetry.lock`
  - **Rust**: `Cargo.toml`, `Cargo.lock`
  - **Go**: `go.mod`, `go.sum`
  - **Monorepos**: Multiple packages under `packages/`, `apps/`, `services/`, `libs/`

### 2. Inspect Entry Points & Build Configuration
- Read the primary build/run scripts from `package.json` or equivalent.
- Note how builds, linters, tests, and dev servers are triggered.
- Identify compiler options (e.g. `tsconfig.json` strictness, path aliases, target).

### 3. Map Key Architectural Layers
- Identify:
  - **Data / Models / Schemas**: Database schemas, ORM configs, types/interfaces.
  - **Core Business Logic**: Domain services, state machines, core engines.
  - **API / Transport**: HTTP controllers, GraphQL resolvers, tRPC routers, CLI commands, WebSocket handlers.
  - **External Integrations**: Third-party APIs, SDK clients, message queues.
  - **Testing Infrastructure**: Test runners (`vitest`, `jest`, `pytest`), fixtures, mock directories.

### 4. Produce a Repository Profile
Summarize findings:
- **Stack & Versions**: Primary language, runtime version, core frameworks.
- **Project Structure**: Monorepo packages vs single package layout.
- **Convention & Patterns**: Code style, naming conventions, error handling standards.
- **Operational Commands**: How to build, test, lint, and run locally.
