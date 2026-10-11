---
name: architecture-design
description: "Architect software systems, module boundaries, data flows, and design patterns. Use when designing new subsystems, refactoring legacy components, choosing data schemas, or defining cross-package interfaces."
---

# Architecture Design

This skill provides a systematic methodology for architecting new features, subsystems, and multi-package interactions within a software codebase.

## When to Use
- Designing new services, modules, or domain layers from scratch.
- Breaking down monoliths or modularizing shared functionality across workspaces.
- Defining schemas, protocols (JSON-RPC, REST, GraphQL, Event Streams), and storage models.
- Addressing non-functional requirements: scalability, latency, memory footprints, and security.

## Core Design Workflow

### 1. Requirements & Constraints Gathering
- Identify functional requirements (what the system must do).
- Identify non-functional requirements (latency, throughput, concurrency, resource limits, offline capability).
- Determine constraints (language, existing database, backward compatibility, deployment targets).

### 2. Domain & Boundary Modeling
- Establish domain boundaries (Bounded Contexts).
- Keep contracts clean and decoupled:
  - Define interfaces, types, and schemas at boundaries.
  - Rely on dependency injection or interface abstraction over concrete global singletons.
  - Separate state management from I/O and protocol transport.

### 3. Data Flow & Sequence Planning
- Map out the lifecycle of a request or task:
  1. Entry point (CLI input, API call, event trigger).
  2. Validation & policy check (zod/pydantic validation, auth/permission gating).
  3. Processing & business logic (agent loop, state machine, worker pipeline).
  4. Persistence & side effects (database transaction, disk write, external call).
  5. Response & audit logging.

### 4. Technical Specification (RFC / ADR)
Document the decision:
- **Context & Problem Statement**: Why are we doing this?
- **Proposed Architecture**: Diagrams, interfaces, data models.
- **Alternatives Considered**: Why alternative approaches were rejected.
- **Migration & Rollout Plan**: How to transition safely without regressions.
