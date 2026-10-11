# Forge — AI Software Engineering Agent

Enterprise-grade AI software engineering agent that works where developers already work: the terminal, the IDE, and the pull request.

## Architecture

- **Agent Core** (`@forge/agent-core`): Shared TypeScript package — agent loop, tool runtime, context engine, approval engine, checkpointing
- **CLI** (`@forge/cli`): Interactive terminal client using Ink
- **VS Code Extension** (`@forge/vscode-extension`): Chat panel, inline diffs, approvals
- **Model Gateway** (`@forge/gateway`): FastAPI service for model routing, auth, metering
- **Control Plane** (`@forge/control-plane`): FastAPI service for orgs, policies, audit
- **Dashboard** (`@forge/dashboard`): React + Vite admin interface

## Quick Start

```bash
# Install dependencies
npm install

# Build all packages
npm run build

# Run the CLI
cd packages/cli && npm run dev

# Run tests
npm test
```

## Development

This is a Turborepo monorepo. Key commands:

```bash
npm run build      # Build all packages
npm run dev        # Start dev mode
npm run test       # Run all tests
npm run typecheck  # Type-check all packages
npm run lint       # Lint all packages
```

## Principles

1. **Local-first**: Code stays on the developer's machine
2. **Verification**: Every change ships with evidence (what ran, what passed)
3. **Governance**: Every action is policy-controlled and auditable
4. **Copilot mode**: Human approves each step; autonomy levels added later as config
