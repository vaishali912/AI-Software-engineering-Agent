# Testing Standards

## Principles & Verification
1. **Evidence-Based Completion**: Never claim a test or check passed without running it and inspecting the output.
2. **Test-Driven Rhythm**: For bug fixes and new features, write a reproducing or failing test first whenever feasible, implement the fix, then verify that tests pass.
3. **Unit vs Integration**:
   - Unit tests must be fast, hermetic, and deterministic with mocked external I/O.
   - Integration tests verify end-to-end component interaction (e.g. tool execution against sandbox or file system).
4. **Coverage Expectations**:
   - All critical branches, error paths, and permission gates require explicit test coverage.
   - Edge cases (null/undefined inputs, empty strings, path traversal attempts, command injection characters) must be tested.
5. **No Flaky Tests**: Tests must not rely on wall-clock timing or external unmocked network services. Use deterministic mocks, fake timers, and temporary isolated test directories.
