# Engineering Standards

## Core Principles
1. **Understand First**: Inspect project structure, config, dependencies, and patterns before proposing or making changes.
2. **Minimal Surface Area**: Implement changes surgically. Avoid unnecessary refactoring or style churning outside the scope of the task.
3. **Idiomatic Code**: Follow the target language and framework conventions (TypeScript strict mode, explicit return types on public APIs, zod validation for external inputs).
4. **Resilience & Defensiveness**: Validate inputs at boundary layers. Handle asynchronous rejections gracefully. Never suppress errors with empty catch blocks.
5. **Architectural Cohesion**: Respect existing abstractions and domain boundaries. New components must follow the project's dependency graph without circular imports.
6. **Documentation & Types**: Provide clear docstrings explaining rationale (not restating code syntax). Maintain strict typing over `any` or loose casts.
