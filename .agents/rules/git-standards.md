# Git Standards

## Version Control Discipline
1. **Pre-flight Inspection**:
   - Always run `git status` and `git diff` before and after modifying files.
   - Never overwrite untracked or modified user work without explicit permission.
2. **Commit Hygiene**:
   - Write clear, imperative commit messages (`feat: ...`, `fix: ...`, `docs: ...`, `refactor: ...`, `test: ...`).
   - Group related changes into single, focused commits. Avoid mixing refactoring with bug fixes.
3. **Branching & Worktrees**:
   - Use dedicated feature branches for complex workflows.
   - Use Git worktrees when working on parallel tasks to avoid dirtying the current working tree.
4. **Clean Diffs**:
   - Ensure changes contain no unwanted white-space churn, temporary debug logging, or dangling artifact files.
   - Double-check `.gitignore` to prevent committing secrets, build artifacts, or environment files.
5. **Safe Branch Completion**:
   - Run complete test suite and linter before requesting PR review or merging branches.
