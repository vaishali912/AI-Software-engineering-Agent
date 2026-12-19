# Omega — AI Software Engineering Agent

Local-first AI software engineering agent that works where developers already work: the terminal, the live studio dashboard, and the repository.

## Repository Structure

```text
Omega/
├── AGENTS.md                 # Root engineering standards loaded into agent context
├── .agents/
│   └── rules/                # Repository-scoped engineering, git, security, and testing rules
├── docs/
│   ├── CRITICAL_BUGS_AND_IMPROVEMENTS.md  # Codebase audit and remediation inventory
│   └── OMEGA_PRD.docx        # Product requirements document
├── packages/
│   ├── agent-core/           # @forge/agent-core — agent loop, orchestrator, tools, sandbox, live server
│   ├── cli/                  # @forge/cli — command-line client (`omega` / legacy alias `forge`)
│   ├── dashboard/            # @forge/dashboard — live web dashboard and UI contract tests
│   └── protocol/             # @forge/protocol — typed entities, schemas, and JSON-RPC/event contracts
├── scripts/                  # Brand check, asset generation, and migration scripts
├── package.json              # Root Turborepo workspace configuration
├── tsconfig.base.json        # Shared TypeScript compiler options
├── tsconfig.json             # Root TypeScript configuration
└── turbo.json                # Turborepo task pipeline configuration
```

> **IDE Skills Location:** Reusable Antigravity IDE skills are stored **outside** the application repository at `~/.gemini/config/skills/` so they stay available globally across all projects without cluttering application source code. The live server discovers workspace `.agents/skills/` if present and falls back to `~/.gemini/config/skills/`.

## Architecture

- **Agent Core (`@forge/agent-core`)**: Core TypeScript package containing the agent loop, multi-agent coordinator, auto-healer, tool runtime, context engine, approval engine, safety boundaries, checkpointing, sandbox runner, session persistence, and HTTP/SSE live server.
- **CLI (`@forge/cli`)**: Terminal interface for running tasks, serving the live dashboard, and rolling back checkpoints.
- **Dashboard (`@forge/dashboard`)**: Static web interface served by the live server with real-time SSE streaming, DAG milestones, file explorer, terminal output, checkpoints, and UI contract verification.
- **Protocol (`@forge/protocol`)**: Shared Zod-validated entities, events, and JSON-RPC protocol envelopes.

## Quick Start

Requires Node.js `>= 20.0.0`.

```bash
# Install dependencies
npm install

# Build all packages
npm run build

# Start the live dashboard and agent server
npm run dev

# Run all test suites
npm test
```

## Development & Verification Commands

This is a Turborepo monorepo. Run commands from the repository root:

```bash
npm run build                  # Build all workspace packages
npm run dev                    # Start the live server and dashboard
npm run live                   # Alias for starting the live server
npm run test                   # Build and run all package tests
npm run typecheck              # Type-check all packages
npm run lint                   # Lint workspace packages
npm run clean                  # Clean build outputs
node scripts/check-brand.mjs   # Verify user-facing branding consistency
```

## Documentation & Standards

- **Engineering Standards**: [AGENTS.md](./AGENTS.md)
- **Workspace Rules**: [.agents/rules/](./.agents/rules/) (engineering, git, security, and testing)
- **Codebase Audit**: [docs/CRITICAL_BUGS_AND_IMPROVEMENTS.md](./docs/CRITICAL_BUGS_AND_IMPROVEMENTS.md)
- **Product Requirements**: [docs/OMEGA_PRD.docx](./docs/OMEGA_PRD.docx)

## Core Principles

1. **Local-first**: Code and checkpoints stay on the developer's machine.
2. **Verification**: Every change ships with evidence of what ran and what passed.
3. **Governance**: Actions are policy-controlled, risk-classified, and auditable.
4. **Copilot mode**: Human approvals gate sensitive operations while supporting configurable autonomy.
