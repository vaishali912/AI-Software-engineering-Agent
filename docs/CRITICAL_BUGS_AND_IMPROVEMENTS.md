# Omega Codebase Audit: 200 Critical & High-Priority Bugs & Improvements

> **Generated:** October 24, 2026  
> **Repository:** Omega (`vaishali912/AI-Software-engineering-Agent`)  
> **Scope:** Full Deep-Level Monorepo Audit (`packages/dashboard`, `packages/agent-core`, `packages/cli`, `packages/protocol`, `scripts/`, root configs)  
> **Status:** Actionable Remediation Inventory

---

## Executive Summary & Visual De-Cluttering Mandate

This audit represents an exhaustive, deep-level investigation of the entire Omega software engineering agent codebase. Across all 4 monorepo packages, protocol specifications, build configurations, and client dashboards, **200 critical and high-priority defects, security vulnerabilities, architectural bottlenecks, and UI clutter issues** have been identified.

### The UI Clutter Problem (Analysis of the User-Uploaded Screenshot)

```
[omega logo] omega [Autonomous]   [• React + TS + SQLite]   [👑 Lead Orchestrator Active]   [• Live: :3001 🔄 ↗]   [• Engine Online]   [Open Studio]
```

#### Why the Screenshot Represents Severe Visual Clutter:
1. **Pill & Badge Saturation:** The top navigation bar crammed **six distinct rounded pill containers** side-by-side in a single row with equal visual weight, creating sensory overload.
2. **Duplicate & Competing Status Signals:** Four separate elements signaled active status simultaneously: `Autonomous` (peach tag), `Active` (green pulse tag), `Live: :3001` (mint badge), and `Engine Online` (pulsing green dot). Users cannot decipher which element represents system connectivity vs. sandbox status vs. agent state.
3. **Misplaced Context:** Deep execution metadata (`React + TypeScript + SQLite`, subagent role `Lead Orchestrator`, and sandbox port controls `Live: :3001 🔄 ↗`) were placed in the *global top navbar* instead of inside the *Studio Workspace Toolbar* where the engineering task is actually run.
4. **Interactive Noise Inside Navigation:** Placing nested refresh (`🔄`) and external link (`↗`) icon buttons inside a navigation badge breaks visual hierarchy and violates the PRD Section 5 De-cluttering Rules ("*One primary button per view; secondary actions in a menu or drawer; no duplicate progress indicators*").

#### Implemented Remediation:
- **Clean Editorial Top Navbar:** The global navigation bar is now reserved exclusively for brand identity (`omega`), three clean semantic links (`Studio`, `Standards`, `Skills`), a single consolidated engine connectivity pill (`● Engine Online`), and one clear primary call-to-action button (`Launch Studio`).
- **Contextual Relocation:** The technology stack pill, active agent role avatar, and live preview sandbox controls have been relocated into the **Studio Control Bar** directly above the workspace and preview pane where they belong, while preserving all existing DOM element IDs to guarantee 100% backward compatibility with `app.js`.

---

## Table of Contents

1. [Category 1: Frontend Architecture, UI De-Cluttering & Client Security (Issues 1–40)](#category-1-frontend-architecture-ui-de-cluttering--client-security-issues-140)
2. [Category 2: Multi-Agent Orchestration, Agent Loop & Context Engine (Issues 41–75)](#category-2-multi-agent-orchestration-agent-loop--context-engine-issues-4175)
3. [Category 3: Approval Engine, Safety & System Security Boundaries (Issues 76–110)](#category-3-approval-engine-safety--system-security-boundaries-issues-76110)
4. [Category 4: Shadow Git, Checkpointing, Rollback & File Tooling (Issues 111–140)](#category-4-shadow-git-checkpointing-rollback--file-tooling-issues-111140)
5. [Category 5: Live Server, SSE Streaming, CLI & Protocol Contracts (Issues 141–170)](#category-5-live-server-sse-streaming-cli--protocol-contracts-issues-141170)
6. [Category 6: Enterprise Governance, RBAC, Reliability, Testing & Build Pipeline (Issues 171–200)](#category-6-enterprise-governance-rbac-reliability-testing--build-pipeline-issues-171200)

---

## Category 1: Frontend Architecture, UI De-Cluttering & Client Security (Issues 1–40)

### 1. Global Navbar Badge Pollution (Screenshot Clutter Issue)
- **File:** `packages/dashboard/public/index.html:24-65`, `styles.css:205-300`
- **Severity:** High
- **Defect:** 6 separate rounded badges/pills jammed together in the sticky header with competing backgrounds, colors, and borders.
- **Impact:** Cluttered, amateur visual presentation violating Section 5 Editorial UI specs and causing cognitive overload.
- **Fix:** Move contextual workspace pills into the Studio toolbar; maintain a tranquil 3-element navbar (Brand, Nav links, Single Status + Primary Action).

### 2. XSS Vulnerability in Event Feed Tool Call Rendering
- **File:** `packages/dashboard/public/app.js:666`
- **Severity:** Critical
- **Defect:** `card.innerHTML` directly interpolates unescaped `evt.toolName` (`<span class="phase-pill phase-apply">TOOL: ${evt.toolName}</span>`).
- **Impact:** Malicious tool names or prompt-injected tool names can execute arbitrary JavaScript in the user's browser.
- **Fix:** Wrap `evt.toolName` with `escapeHtml(evt.toolName)` or construct using `document.createElement` and `textContent`.

### 3. XSS Vulnerability in Task DAG Node Description & Title
- **File:** `packages/dashboard/public/app.js:358-378`
- **Severity:** Critical
- **Defect:** `dagMilestonesContainer.innerHTML = dag.nodes.map(...)` interpolates LLM-generated milestone strings.
- **Impact:** Untrusted model completions containing HTML or `<script>` tags lead to stored XSS in the dashboard.
- **Fix:** Strictly sanitize all milestone fields using `escapeHtml()` or native DOM text nodes.

### 4. DOM Memory Leak in Unbounded Event Feed
- **File:** `packages/dashboard/public/app.js:627-710`
- **Severity:** High
- **Defect:** `eventsFeed.appendChild(card)` appends new DOM nodes indefinitely for every SSE event with no cap or virtualization.
- **Impact:** Long-running tasks with thousands of logs consume hundreds of megabytes of RAM, causing severe browser lag and UI freezes.
- **Fix:** Implement a sliding DOM window (e.g., maximum 300 visible nodes), removing oldest items when the threshold is reached.

### 5. Blocking Browser `alert()` in Approval Submission
- **File:** `packages/dashboard/public/app.js:622`
- **Severity:** Medium
- **Defect:** `catch (err) { alert('Failed to submit approval: ' + err.message); }` halts browser execution synchronously.
- **Impact:** Breaks user flow, feels jarring and unprofessional, blocks background SSE updates while the alert modal is open.
- **Fix:** Replace `alert()` with a non-blocking toast notification or an in-app error banner.

### 6. Silent Failure in `decideApproval` on Non-200 HTTP Responses
- **File:** `packages/dashboard/public/app.js:614-620`
- **Severity:** Critical
- **Defect:** `await fetch(...)` does not check `res.ok`. A 404 or 500 status from the server still executes `approvalBanner.classList.add('hidden')`.
- **Impact:** The UI hides the approval banner, but the approval remains pending on the backend, permanently stalling the agent loop.
- **Fix:** Check `if (!res.ok) throw new Error(await res.text());` before clearing the approval UI.

### 7. Overly Permissive Iframe Sandbox Configuration
- **File:** `packages/dashboard/public/index.html:350`
- **Severity:** Critical
- **Defect:** `sandbox="allow-forms allow-modals allow-popups allow-presentation allow-same-origin allow-scripts"`
- **Impact:** Combining `allow-scripts` and `allow-same-origin` on localhost allows sandboxed code to access the parent dashboard's cookies, storage, and DOM.
- **Fix:** Serve the preview from a distinct sub-origin or port with isolated storage, and remove `allow-same-origin` if running on the dashboard origin.

### 8. Hardcoded Port 3001 in Iframe Markup
- **File:** `packages/dashboard/public/index.html:347`
- **Severity:** High
- **Defect:** `src="http://localhost:3001"` hardcoded in static HTML.
- **Impact:** If port 3001 is already occupied and the sandbox boots on port 3002, the iframe fails to load or displays unrelated content.
- **Fix:** Initialize iframe `src` dynamically from `/api/sandbox/status` or the `ProtocolEventType.SandboxStatusChange` event payload.

### 9. Lingering "Emergent" Branding in Studio Header
- **File:** `packages/dashboard/public/index.html:107`
- **Severity:** Medium
- **Defect:** `<span class="studio-name">Emergent Autonomous Studio</span>` remains in the toolbar markup.
- **Impact:** Violates the Phase V1 complete rename mandate to Omega.
- **Fix:** Rename to `Omega Autonomous Studio`.

### 10. Auto-Scroll Locks User Out of Scrolling Terminal/Feed
- **File:** `packages/dashboard/public/app.js:343, 672`
- **Severity:** Medium
- **Defect:** Unconditional `eventsFeed.scrollTop = eventsFeed.scrollHeight` forces the scrollbar to the bottom even when the user is reading earlier logs.
- **Impact:** Frustrating user experience; prevents reading error traces or past tool outputs while streaming.
- **Fix:** Check if user has scrolled away from the bottom (`scrollHeight - scrollTop - clientHeight > 40px`); only auto-scroll if already at the bottom or if auto-scroll checkbox is checked.

### 11. Hardcoded Inline Styles Violating Design Tokens
- **File:** `packages/dashboard/public/app.js:697-700`
- **Severity:** Low
- **Defect:** `style="background:#fee2e2;color:#b91c1c"` hardcoded on error phase badges.
- **Impact:** Bypasses token system (`var(--err)`, `var(--rose-light)`) and breaks visual consistency across themes.
- **Fix:** Use standard semantic utility classes like `.phase-err`.

### 12. Residual Ambient Glow and Gradient CSS Rules
- **File:** `packages/dashboard/public/styles.css:21, 146-148`
- **Severity:** Low
- **Defect:** Dead `.ambient-glow` markup and gradient definitions remain in CSS.
- **Impact:** Unnecessary CSS bloat; violates the pure Editorial flat cream canvas principle.
- **Fix:** Remove unused gradient animation keyframes and `.ambient-glow` DOM elements.

### 13. File Explorer Flat List Lacks Directory Hierarchy
- **File:** `packages/dashboard/public/app.js:449-465`
- **Severity:** Medium
- **Defect:** Workspace files are rendered as a flat list with no tree indentation, folding, or path grouping.
- **Impact:** Navigating projects with hundreds of nested files in subfolders is disorganized and unwieldy.
- **Fix:** Parse file paths into a nested tree structure with collapsible directory toggles.

### 14. Missing Empty State Characters in Dashboard Panes
- **File:** `packages/dashboard/public/index.html`, `app.js:445, 540`
- **Severity:** Low
- **Defect:** Empty states display plain text like `"No checkpoints yet"` without the PRD Section 10 character cast (Peeker, Guard, Builder).
- **Impact:** Drab, generic feel failing the Editorial UI Spec requirement.
- **Fix:** Add SVG character illustrations with single-sentence descriptions and primary actions.

### 15. Checkpoints Table Fails to Render Missing Git Refs
- **File:** `packages/dashboard/public/app.js:544-552`
- **Severity:** High
- **Defect:** Checkpoint template string accesses `c.gitRef.slice(0, 8)` without null check.
- **Impact:** Throws `TypeError: Cannot read properties of undefined (reading 'slice')` if a checkpoint is recorded without a gitRef, crashing the tab.
- **Fix:** Add fallback: `(c.gitRef || 'HEAD').slice(0, 8)`.

### 16. Code Viewer Lacks Syntax Highlighting & Line Numbers
- **File:** `packages/dashboard/public/app.js:485-495`
- **Severity:** Medium
- **Defect:** Files are rendered as plain unformatted text inside `<pre><code>`.
- **Impact:** Poor developer experience; hard to read syntax, inspect diffs, or identify line numbers.
- **Fix:** Integrate lightweight syntax highlighting (Prism or highlight.js micro-bundle) with line numbering.

### 17. Copy Code Button Memory Leak on Fast Unmount
- **File:** `packages/dashboard/public/app.js:501`
- **Severity:** Low
- **Defect:** `setTimeout(() => { btnCopyCode.textContent = 'Copy'; }, 2000)` has no clear timer reference.
- **Impact:** Potential memory leak or orphaned timers if tab is rapidly switched.
- **Fix:** Store timeout ID and clear before re-binding.

### 18. Diff Viewer Displays Raw JSON Hunk Dumps
- **File:** `packages/dashboard/public/app.js:688`
- **Severity:** Medium
- **Defect:** Diffs are rendered as `JSON.stringify(evt.hunks, null, 2)` instead of unified green/red diff blocks.
- **Impact:** Completely unreadable for developers reviewing agent mutations.
- **Fix:** Implement unified diff renderer with `+` / `-` lines and syntax coloring.

### 19. Missing Keyboard Trap & Accessibility on Modals/Drawers
- **File:** `packages/dashboard/public/index.html`
- **Severity:** High
- **Defect:** Modals and approval panels do not trap focus or support `Escape` key dismissal.
- **Impact:** Fails WCAG 2.1 AA accessibility compliance; keyboard-only users get lost in navigation.
- **Fix:** Add focus trapping utility and global `keydown` listener for `Escape`.

### 20. Missing Offline Connection Banner
- **File:** `packages/dashboard/public/app.js:235-245`
- **Severity:** Medium
- **Defect:** When SSE drops, only a tiny badge says "Reconnecting...", with no prominent persistent banner.
- **Impact:** Users may submit tasks while disconnected, leading to silent drops.
- **Fix:** Add sticky top offline banner with retry countdown and manual "Reconnect Now" button.

### 21. Console Clear Button Does Not Reset Event Counter Badge
- **File:** `packages/dashboard/public/app.js:195-198`
- **Severity:** Low
- **Defect:** Clicking "Clear Feed" clears DOM nodes but does not reset `feedCount.textContent` or internal state.
- **Impact:** Shows mismatched count (e.g. "0 items" in DOM but badge says "42 events").
- **Fix:** Reset `eventCount = 0` and update `feedCount.textContent = '0 events'`.

### 22. Inconsistent Z-Index Stacking
- **File:** `packages/dashboard/public/styles.css:154, 400, 850`
- **Severity:** Medium
- **Defect:** Z-indexes are set arbitrarily (`100`, `999`, `50`) without a centralized token scale.
- **Impact:** Modals clip behind sticky headers; tooltips render underneath iframes.
- **Fix:** Define `--z-base: 1; --z-sticky: 100; --z-drawer: 200; --z-modal: 300; --z-toast: 400;`.

### 23. Mobile Viewport Overflow Below 768px
- **File:** `packages/dashboard/public/styles.css:1200-1350`
- **Severity:** High
- **Defect:** Studio dual-pane layout uses fixed minimum widths without collapsing on mobile screens.
- **Impact:** Horizontal scrollbar appears; text truncates offscreen on phones and small tablets.
- **Fix:** Stack left and right panes vertically at `< 1024px` breakpoint with 100% width.

### 24. Missing ARIA Roles on Custom Tab Buttons
- **File:** `packages/dashboard/public/index.html:299-312`
- **Severity:** Medium
- **Defect:** Right pane tabs are standard `<button>` elements without `role="tablist"`, `role="tab"`, or `aria-selected`.
- **Impact:** Screen readers cannot announce active tab or total tab count.
- **Fix:** Add `role="tablist"` to parent and `role="tab"`, `aria-selected="true|false"` to each button.

### 25. Hardcoded Google Fonts URLs Slowing Initial Paint
- **File:** `packages/dashboard/public/index.html:15-16`
- **Severity:** Medium
- **Defect:** External `<link href="https://fonts.googleapis.com/css2?...">` remains in HTML head despite self-hosted WOFF2 fonts being installed.
- **Impact:** Blocking network request on page load; causes Flash of Invisible Text (FOIT) if offline.
- **Fix:** Remove Google Fonts external link and rely exclusively on self-hosted `@font-face` WOFF2 fonts.

### 26. Lack of Task Composer Input Auto-Resize
- **File:** `packages/dashboard/public/app.js:25`
- **Severity:** Low
- **Defect:** `#task-input` textarea has fixed 3-row height and does not expand as the user writes multi-paragraph specs.
- **Impact:** Users struggle to review complex multi-line prompts inside a tiny scrolling box.
- **Fix:** Add `input` event listener that sets `textarea.style.height = textarea.scrollHeight + 'px'`.

### 27. Missing Confirmation on Destructive Rollback
- **File:** `packages/dashboard/public/app.js:560-580`
- **Severity:** High
- **Defect:** Clicking "1-Click Rollback" initiates checkpoint restore without a modal confirmation.
- **Impact:** Accidental clicks permanently discard uncommitted workspace changes.
- **Fix:** Display confirmation dialog: *"Roll back to this checkpoint? Later changes will be undone."*

### 28. Subagent Transition Toast Missing Sound/Haptic Feedback
- **File:** `packages/dashboard/public/app.js:320`
- **Severity:** Low
- **Defect:** Role switches happen silently in the UI.
- **Impact:** Users looking at code or logs miss the fact that the agent transitioned from Architect to QA.
- **Fix:** Add subtle visual pulse animation and optional audio chime on subagent handoffs.

### 29. Unsanitized File Path Display in Explorer
- **File:** `packages/dashboard/public/app.js:450`
- **Severity:** Medium
- **Defect:** Direct interpolation of item filename in file list DOM string without escaping.
- **Impact:** Malicious filenames (e.g. `"<img src=x onerror=...>.ts"`) trigger XSS.
- **Fix:** Sanitize filename before generating list item markup.

### 30. Unhandled Image Loading Errors in Brand Assets
- **File:** `packages/dashboard/public/index.html:599`
- **Severity:** Low
- **Defect:** Footer `<img src="assets/logo-mark.svg">` has no `onerror` fallback.
- **Impact:** Broken image icon displayed if asset fails to load.
- **Fix:** Add inline SVG fallback or `onerror="this.style.display='none'"`.

### 31. Absence of Keyboard Shortcut for Studio Dispatch
- **File:** `packages/dashboard/public/app.js:150`
- **Severity:** Low
- **Defect:** Tooltip says "Ctrl + Enter to dispatch" but event listener does not support `Cmd + Enter` on macOS.
- **Impact:** Mac users cannot dispatch tasks via keyboard shortcut.
- **Fix:** Check `(e.ctrlKey || e.metaKey) && e.key === 'Enter'`.

### 32. Missing Loading Skeletons for Checkpoint and File Trees
- **File:** `packages/dashboard/public/app.js:440, 530`
- **Severity:** Low
- **Defect:** Displays empty state immediately while async fetch is still in flight.
- **Impact:** Jarring content flash from "No files yet" to file list once the API responds.
- **Fix:** Render pulse skeleton loaders while fetching API data.

### 33. Multi-Tab State Incoherence
- **File:** `packages/dashboard/public/app.js`
- **Severity:** Medium
- **Defect:** Opening dashboard in two tabs causes duplicate approvals and desynchronized event counts.
- **Impact:** Approving an action in tab A leaves tab B displaying a stale pending approval banner.
- **Fix:** Use `BroadcastChannel` or `window.addEventListener('storage')` to sync approval resolution across tabs.

### 34. Non-Standard Button Tap Targets on Touch Devices
- **File:** `packages/dashboard/public/styles.css:298-310`
- **Severity:** Medium
- **Defect:** Top icon buttons have `padding: 2px; width: 22px; height: 22px;`.
- **Impact:** Fails mobile touch target guideline (minimum 44 × 44px).
- **Fix:** Set minimum touch target dimensions to 40 × 40px with appropriate padding.

### 35. Hardcoded Currency Formatting in Usage Displays
- **File:** `packages/dashboard/public/app.js`
- **Severity:** Low
- **Defect:** Currency formatted as `$0.00` with hardcoded US Dollar symbols.
- **Impact:** Incompatible with internationalization or alternative billing currencies.
- **Fix:** Use `Intl.NumberFormat(navigator.language, { style: 'currency', currency: 'USD' })`.

### 36. Missing CSRF Token Header on State-Changing API Calls
- **File:** `packages/dashboard/public/app.js:614, 730`
- **Severity:** High
- **Defect:** `POST /api/runs` and `POST /api/approvals/...` send raw JSON without CSRF protection tokens.
- **Impact:** Cross-site scripts can trigger unauthorized agent execution on user's local instance.
- **Fix:** Inject session-scoped CSRF header on all mutating requests.

### 37. Unhandled Rejection on Clipboard API Copy
- **File:** `packages/dashboard/public/app.js:498`
- **Severity:** Low
- **Defect:** `navigator.clipboard.writeText(...)` lacks `.catch(...)` error handling.
- **Impact:** Uncaught promise rejection if browser denies clipboard permission.
- **Fix:** Add `.catch(() => fallbackCopyToClipboard(text))`.

### 38. Lack of Tab Focus Visual Indicator in Code Viewer
- **File:** `packages/dashboard/public/styles.css:980`
- **Severity:** Low
- **Defect:** Code viewer pre block has `tabindex="0"` but no custom `:focus-visible` styling.
- **Impact:** Screen reader and keyboard navigation users cannot tell when the code pane has focus.
- **Fix:** Apply `3px solid var(--focus)` on `:focus-visible`.

### 39. Missing Version Indicator in Footer
- **File:** `packages/dashboard/public/index.html:595-612`
- **Severity:** Low
- **Defect:** Footer copyright displays year but lacks application build version and commit hash.
- **Impact:** Difficult to triage user bug reports without visible version strings.
- **Fix:** Display dynamic version string from `/api/status`.

### 40. Iframe Loading Overlay Stays Active on Sandbox Crash
- **File:** `packages/dashboard/public/app.js:390-405`
- **Severity:** High
- **Defect:** If the sandbox dev server crashes during rebuild, `#iframe-overlay` stays visible forever with spinner.
- **Impact:** User cannot see terminal output or error diagnosis inside the viewport.
- **Fix:** Dismiss overlay and show error state when `ProtocolEventType.SandboxStatusChange` status is `error`.

---

## Category 2: Multi-Agent Orchestration, Agent Loop & Context Engine (Issues 41–75)

### 41. Unhandled `JSON.parse` Crash on Malformed Tool Arguments in Coordinator
- **File:** `packages/agent-core/src/orchestrator/coordinator.ts:254`
- **Severity:** Critical
- **Defect:** `JSON.parse(call.arguments || '{}')` is executed without a try-catch block.
- **Impact:** If the LLM generates slightly malformed JSON, markdown fences, or trailing commas, the coordinator throws an unhandled SyntaxError and crashes the entire build task.
- **Fix:** Wrap in safe parser with fallback sanitization (`cleanAndParseJson`).

### 42. Unhandled `JSON.parse` Crash in Single-Agent Loop
- **File:** `packages/agent-core/src/agent-loop.ts:170`
- **Severity:** Critical
- **Defect:** Direct `JSON.parse(call.arguments || '{}')` without error boundary in `AgentLoop.executeTask()`.
- **Impact:** Crashes the single-agent execution loop immediately on invalid model output.
- **Fix:** Implement robust argument parser that catches exceptions and feeds error back to model as a tool error.

### 43. Swallowed Tool Streaming Output in Coordinator
- **File:** `packages/agent-core/src/orchestrator/coordinator.ts:293`
- **Severity:** High
- **Defect:** Tool execution context provides an empty lambda: `emit: () => {}`.
- **Impact:** Subagent tool runs (like `run_command` terminal output or test execution logs) are completely silenced and never streamed to the UI dashboard.
- **Fix:** Forward inner tool emissions to `this.emitEvent(...)` as `ProtocolEventType.TerminalLog` or `ProtocolEventType.Status`.

### 44. Missing `ToolResult` Event Emission in Multi-Agent Coordinator
- **File:** `packages/agent-core/src/orchestrator/coordinator.ts:295`
- **Severity:** High
- **Defect:** After tool execution completes, the coordinator stores `toolCall.result = res` but fails to emit any event to clients.
- **Impact:** The dashboard events feed shows tool invocations started, but never shows their completion, output, or error status.
- **Fix:** Emit `ProtocolEventType.ToolResult` with status, output snippet, and execution duration.

### 45. Missing `ToolResult` Event Emission in Agent Loop
- **File:** `packages/agent-core/src/agent-loop.ts:258`
- **Severity:** High
- **Defect:** Agent loop completes tool execution and records result, but emits no corresponding completion protocol event.
- **Impact:** UI clients cannot update tool call cards from "running" to "completed".
- **Fix:** Broadcast typed `ToolResult` event over SSE transport.

### 46. Unbounded Context Explosion in Agent Loop
- **File:** `packages/agent-core/src/agent-loop.ts:140, 261`
- **Severity:** Critical
- **Defect:** Every assistant message and raw tool result (even 100KB file reads) is pushed directly into `conversation` without trimming.
- **Impact:** Exceeds LLM context window after 5–10 iterations, triggering token limit fatal errors.
- **Fix:** Integrate `ContextEngine.pruneContext()` to summarize or evict older tool outputs using a token budget.

### 47. Unhandled Background Task Promise Rejection in Live Server
- **File:** `packages/agent-core/src/server/live-server.ts:453-463`
- **Severity:** Critical
- **Defect:** POST `/api/runs` executes `(async () => { ... })()` with only a `console.error` in the catch block.
- **Impact:** If `executeBuildTask` throws, `activeRun.status` remains `running` in server memory forever; no error event is sent to SSE clients.
- **Fix:** Update `activeRun.status = RunStatus.Failed` and broadcast `ProtocolEventType.Error` on unhandled rejection.

### 48. Static Hardcoded 4-Milestone Task DAG
- **File:** `packages/agent-core/src/orchestrator/coordinator.ts:314-345`
- **Severity:** High
- **Defect:** `generateInitialDag()` returns the exact same 4 monolithic milestones (Architecture, Core Engine, Fullstack UI, QA) regardless of the prompt.
- **Impact:** Minor bug fixes, documentation updates, or code review prompts are forced through an inappropriate 4-stage full-stack scaffold.
- **Fix:** Prompt the Lead Orchestrator model to generate a dynamic, task-tailored Task DAG with variable milestone counts.

### 49. Failed Milestone Leaves DAG in Inconsistent State
- **File:** `packages/agent-core/src/orchestrator/coordinator.ts:180-192`
- **Severity:** High
- **Defect:** When a milestone throws an error, execution jumps to the outer catch block without updating the active milestone's status to `failed`.
- **Impact:** The UI DAG continues showing the milestone in `in_progress` spinner indefinitely.
- **Fix:** Mark `milestone.status = 'failed'` and emit DAG update before re-throwing or exiting.

### 50. Inability to Cancel In-Flight Child Subagents
- **File:** `packages/agent-core/src/orchestrator/coordinator.ts:116`
- **Severity:** High
- **Defect:** Abort signal is only checked *between* milestones; long-running subagent tool calls (e.g. `npm install`) cannot be cancelled mid-execution.
- **Impact:** Tasks cannot be stopped promptly when the user clicks Cancel or closes the window.
- **Fix:** Pass `this.abortController.signal` into `executeMilestone` and down into tool execution contexts.

### 51. Auto-Healer Infinite Loop Risk on Unfixable Syntax Errors
- **File:** `packages/agent-core/src/orchestrator/auto-healer.ts:80-120`
- **Severity:** High
- **Defect:** While a max attempts cap (3) exists, the healer repeats the exact same patch prompt without tracking previously failed patches.
- **Impact:** The agent oscillates between two invalid edits, burning tokens and wall-clock time.
- **Fix:** Maintain a history of attempted repair diffs and inject negative constraints into subsequent prompts.

### 52. Missing Workspace Concurrency Lock
- **File:** `packages/agent-core/src/server/live-server.ts:440`
- **Severity:** Critical
- **Defect:** Nothing prevents dispatching multiple concurrent runs in the same workspace directory.
- **Impact:** Two parallel agents simultaneously editing files corrupt the workspace and git index.
- **Fix:** Implement a workspace run mutex; return `409 Conflict` if a task is already running.

### 53. Divergent Single-Agent vs Multi-Agent State Tracking
- **File:** `packages/agent-core/src/server/live-server.ts:456-458`
- **Severity:** Medium
- **Defect:** `/api/dag` only inspects `this.coordinator.getCurrentDag()`. Single-agent runs have no DAG.
- **Impact:** Running single-agent mode breaks the dashboard DAG visualization widget.
- **Fix:** Synthesize a single-milestone DAG for single-agent runs so UI contracts remain uniform.

### 54. Context Engine Fails to Reload Modified `AGENTS.md` Rules
- **File:** `packages/agent-core/src/context/rules-loader.ts`
- **Severity:** Medium
- **Defect:** Project rules are cached in memory on first load and never re-read during the session.
- **Impact:** User edits to `AGENTS.md` during development are ignored until the server is rebooted.
- **Fix:** Check `fs.stat(mtime)` or watch the rules file for changes.

### 55. Model Client Lacks Request Timeout
- **File:** `packages/agent-core/src/model/client.ts`
- **Severity:** High
- **Defect:** Network fetch requests to LLM inference endpoints do not pass an `AbortSignal.timeout()`.
- **Impact:** A dropped network connection or stalled inference gateway hangs the agent process permanently.
- **Fix:** Enforce a strict 60-second default request timeout with configurable override.

### 56. Mocked Token Usage and Cost Tracking in Coordinator
- **File:** `packages/agent-core/src/orchestrator/coordinator.ts:102-104`
- **Severity:** Medium
- **Defect:** Cost and token numbers are hardcoded estimates rather than accumulated from actual provider responses.
- **Impact:** Violates PRD Section 2 Lesson 7 ("Transparent usage and cost at all times, to avoid credit anxiety").
- **Fix:** Accumulate `completion.usage.inputTokens` and `outputTokens` after every model call.

### 57. Checkpoint Overhead on Read-Only Tool Execution
- **File:** `packages/agent-core/src/agent-loop.ts:231`
- **Severity:** Medium
- **Defect:** Tool permission check can incorrectly trigger shadow git commits if permissions are loosely classified.
- **Impact:** Significant I/O latency on every command.
- **Fix:** Explicitly guard `createCheckpoint` to execute *only* on verified mutating write tools.

### 58. Auto-Healer Only Verifies Build, Ignores Test Suites
- **File:** `packages/agent-core/src/orchestrator/auto-healer.ts:206`
- **Severity:** High
- **Defect:** Verification command is hardcoded to `'npm run build'`.
- **Impact:** Logic bugs and failing unit tests pass through QA milestone as "clean" as long as TypeScript compiles.
- **Fix:** Execute test command (`npm test`) sequentially after build check passes.

### 59. Missing Rollback on Total DAG Failure
- **File:** `packages/agent-core/src/orchestrator/coordinator.ts:180`
- **Severity:** High
- **Defect:** If milestone 3 fails catastrophically, the workspace is left in a dirty, broken intermediate state.
- **Impact:** Users are forced to manually diagnose and revert broken files.
- **Fix:** Offer automated rollback to pre-task baseline checkpoint upon unrecoverable failure.

### 60. Subagent System Prompts Lack Structured Output Schema Guidance
- **File:** `packages/agent-core/src/orchestrator/roles.ts:29-77`
- **Severity:** Medium
- **Defect:** System prompts describe roles in prose but lack explicit JSON-schema tool calling instructions.
- **Impact:** Lower-tier local models generate conversational chatter instead of invoking tools.
- **Fix:** Append strict schema format instructions and tool invocation examples to all role prompts.

### 61. AbortSignal Disconnected from Model Completion
- **File:** `packages/agent-core/src/orchestrator/coordinator.ts:226`
- **Severity:** High
- **Defect:** `this.modelClient.complete(...)` does not receive `this.abortController.signal`.
- **Impact:** Clicking Cancel does not cancel ongoing model generation; tokens continue to be consumed.
- **Fix:** Forward abort signal through `ModelClient.complete({ signal })`.

### 62. Session Manager Does Not Persist Active DAG to Disk
- **File:** `packages/agent-core/src/session/session.ts`
- **Severity:** Medium
- **Defect:** Run steps are persisted, but the Task DAG structure is kept only in volatile coordinator memory.
- **Impact:** Refreshing the browser or reconnecting loses the DAG milestone history.
- **Fix:** Store serialized `TaskDag` inside `Run` object and persist via `saveSession`.

### 63. Incomplete Tool Definitions Passed to Model Client
- **File:** `packages/agent-core/src/tools/schemas.ts`
- **Severity:** Medium
- **Defect:** Zod schemas lack detailed field `.describe(...)` strings for some tools.
- **Impact:** Models misinterpret parameter semantics (e.g. relative vs absolute paths).
- **Fix:** Annotate every parameter with clear descriptions and constraints.

### 64. Race Condition in Rapid Sequential Tool Execution
- **File:** `packages/agent-core/src/agent-loop.ts:166-267`
- **Severity:** High
- **Defect:** If an assistant returns 5 tool calls, they are executed sequentially, but file system changes from tool 1 can invalidate tool 2's assumptions before tool 2 runs.
- **Impact:** Multi-file edits fail halfway through.
- **Fix:** Validate file existence and fresh content before each individual tool execution.

### 65. Missing Exponential Backoff on 429 Rate Limits
- **File:** `packages/agent-core/src/model/client.ts`
- **Severity:** High
- **Defect:** When upstream LLM provider returns HTTP 429 (Too Many Requests), client fails immediately.
- **Impact:** Transient rate limit spikes crash long autonomous tasks.
- **Fix:** Implement exponential backoff retry with jitter (up to 3 retries).

### 66. Auto-Healer Blind Patching (No Diff Verification)
- **File:** `packages/agent-core/src/orchestrator/auto-healer.ts:125`
- **Severity:** High
- **Defect:** Applies code edits without checking if the diff exceeds a reasonable safety size.
- **Impact:** Model can hallucinate and overwrite an entire file with a 500-line stub.
- **Fix:** Enforce maximum diff mutation threshold (e.g. maximum 50 changed lines per heal patch).

### 67. No Fallback Model Provider Chain
- **File:** `packages/agent-core/src/model/client.ts`
- **Severity:** Medium
- **Defect:** Model client only communicates with a single provider endpoint.
- **Impact:** A single provider outage halts all engineering tasks.
- **Fix:** Implement secondary fallback provider configuration.

### 68. Non-Monotonic Step ID Generation Across Subagents
- **File:** `packages/agent-core/src/session/session.ts:85`
- **Severity:** Low
- **Defect:** Step IDs use random UUIDs without an incrementing sequence number.
- **Impact:** Event logs rendered out-of-order if network packets arrive with millisecond clock skew.
- **Fix:** Add monotonic integer index (`stepIndex: 1, 2, 3...`) to every step.

### 69. Memory Leak in Unbounded Session Run History
- **File:** `packages/agent-core/src/session/session.ts`
- **Severity:** Medium
- **Defect:** All historical runs for a session remain in memory indefinitely.
- **Impact:** Memory footprint grows continuously on long-lived daemon servers.
- **Fix:** Keep only active run in memory; archive completed runs to disk.

### 70. Command Stderr Discarded on Non-Zero Exit Code
- **File:** `packages/agent-core/src/tools/run-command.ts:80-95`
- **Severity:** High
- **Defect:** Tool output truncation sometimes clips stderr when command fails with exit code 1.
- **Impact:** Model receives empty error string and cannot diagnose why `npm build` failed.
- **Fix:** Prioritize capturing and returning the tail of `stderr` on non-zero exit codes.

### 71. Task DAG Strictly Sequential (No Parallel Step Support)
- **File:** `packages/agent-core/src/orchestrator/coordinator.ts:115`
- **Severity:** Medium
- **Defect:** Milestones must execute in serial `for ... of` loop.
- **Impact:** Independent frontend and backend tasks cannot run concurrently, doubling build times.
- **Fix:** Support DAG dependency trees where milestones with satisfied prerequisites run in parallel.

### 72. Lack of Disk Verification After Coder Milestone
- **File:** `packages/agent-core/src/orchestrator/coordinator.ts:290-297`
- **Severity:** High
- **Defect:** Milestone finishes without verifying that proposed files actually exist on the filesystem.
- **Impact:** Agent claims milestone completed, but code was never written to disk.
- **Fix:** Stat each targeted file; fail milestone if files were not created.

### 73. Direct Prompt Injection Vulnerability in Context Assembly
- **File:** `packages/agent-core/src/context/engine.ts`
- **Severity:** Critical
- **Defect:** Raw user input is concatenated into the system prompt string without framing or escaping.
- **Impact:** Adversarial user input can override system instructions and bypass safety policies.
- **Fix:** Use standard role demarcation (`role: 'user'`) and sanitize delimiter strings.

### 74. Inconsistent Temperature Across Subagent Roles
- **File:** `packages/agent-core/src/orchestrator/roles.ts`
- **Severity:** Medium
- **Defect:** All subagents use default temperature (0.7).
- **Impact:** QA and Coder roles hallucinate syntax errors; Architect role lacks precision.
- **Fix:** Set `temperature: 0.1` for QA/Coder (deterministic) and `0.4` for Architect (creative structure).

### 75. Missing Token Count Budgeter Enforcement
- **File:** `packages/agent-core/src/context/budgeter.ts`
- **Severity:** High
- **Defect:** Budgeter computes token allocations but does not actively truncate files when budget is exceeded.
- **Impact:** Context files exceed model limits unexpectedly.
- **Fix:** Enforce hard character truncation based on computed token budget before returning context.

---

## Category 3: Approval Engine, Safety & System Security Boundaries (Issues 76–110)

### 76. Unhandled Hanging Promise in `ApprovalEngine.requestApproval()`
- **File:** `packages/agent-core/src/approval/engine.ts:151`
- **Severity:** Critical
- **Defect:** The approval promise has no expiration timer or timeout handler.
- **Impact:** If an approval is not answered by the user, the agent process hangs in memory indefinitely.
- **Fix:** Add configurable timeout (default 10 minutes) that auto-rejects or pauses the run.

### 77. Double-Resolve Race Condition in Approval Engine
- **File:** `packages/agent-core/src/approval/engine.ts:160-176`
- **Severity:** High
- **Defect:** The `resolve` closure does not check if it has already been called.
- **Impact:** If both UI and CLI attempt to submit a decision, duplicate events are emitted and history is corrupted.
- **Fix:** Add `let isResolved = false; if (isResolved) return; isResolved = true;`.

### 78. Nested Credential Path Security Bypass in `resolveSafePath`
- **File:** `packages/agent-core/src/safety/boundary.ts:66-74`
- **Severity:** Critical
- **Defect:** `relativePath === blocked || relativePath.startsWith(blocked + path.sep)` only checks root files. A nested path like `server/.env` or `backend/.aws/credentials` evaluates to `server/.env` and is NOT blocked!
- **Impact:** Malicious tasks can read secret credentials from any subfolder in the workspace without triggering approval gating.
- **Fix:** Split `relativePath` into segments and check if *any* segment matches a blocked pattern, or use regex matching.

### 79. Full `process.env` Leak in `run_command`
- **File:** `packages/agent-core/src/tools/run-command.ts:50`
- **Severity:** Critical
- **Defect:** `env: { ...process.env, FORCE_COLOR: '0' }` passes host environment variables to all spawned commands.
- **Impact:** Any command executed by the agent (e.g. `npm postinstall` scripts) can read and leak API keys, tokens, and credentials.
- **Fix:** Whitelist only safe environment variables (`PATH`, `HOME`, `LANG`, etc.) and scrub all sensitive credentials before spawning.

### 80. Process Termination Failure on Windows in `run_command`
- **File:** `packages/agent-core/src/tools/run-command.ts:58-59`
- **Severity:** High
- **Defect:** `proc.kill('SIGTERM')` and `proc.kill('SIGKILL')` do not terminate child process trees on Windows when using `cmd.exe /c`.
- **Impact:** Spawned dev-servers and compiler tasks remain orphaned in the background, consuming CPU and locking files.
- **Fix:** On Windows, execute `taskkill /pid ${proc.pid} /T /F` to ensure entire process tree is terminated.

### 81. Overly Broad Pattern Remembering in Approval Engine
- **File:** `packages/agent-core/src/approval/engine.ts:232-240`
- **Severity:** High
- **Defect:** `extractCommandPattern` extracts only `parts[0] parts[1]`. Remembering `git checkout` for `git checkout file.txt` also auto-approves `git checkout -f main` (discarding changes).
- **Impact:** Dangerous, destructive commands are executed without human review.
- **Fix:** Require full exact match for command remembering, and never remember commands containing flags like `-f`, `--force`, or destructive verbs.

### 82. Undefined File Path Auto-Approves Entire Workspace
- **File:** `packages/agent-core/src/approval/engine.ts:220, 228`
- **Severity:** Critical
- **Defect:** `this.rememberedPatterns.has(`${toolName}:${args.path ?? '*'}`)`. If `args.path` is undefined, it remembers `edit_file:*`.
- **Impact:** Auto-approves all subsequent file edits across the entire workspace without prompting the user.
- **Fix:** Never fallback to wildcard `*` when storing or checking remembered patterns.

### 83. Memory Leak in Unbounded Approval History
- **File:** `packages/agent-core/src/approval/engine.ts:71, 173`
- **Severity:** Medium
- **Defect:** `this.approvalHistory.push(approval)` appends to an array that is never trimmed.
- **Impact:** Consumes memory indefinitely in continuous server runs.
- **Fix:** Cap `approvalHistory` to the last 100 entries.

### 84. `updatePolicy` Loses `rememberedPatterns` Reference
- **File:** `packages/agent-core/src/approval/engine.ts:189-191`
- **Severity:** Medium
- **Defect:** `this.policy = { ...this.policy, ...policy }` updates the policy object but does not synchronize `this.rememberedPatterns`.
- **Impact:** Policy updates passed from configuration files fail to apply remembered patterns.
- **Fix:** Re-assign `this.rememberedPatterns = this.policy.rememberedPatterns ?? new Set();`.

### 85. Destructive Command Regex Missing Dangerous Patterns
- **File:** `packages/agent-core/src/safety/risk-classifier.ts`
- **Severity:** High
- **Defect:** Misses commands like `chmod -R 777`, `mkfs`, `dd`, `chown`, and PowerShell equivalents like `Remove-Item -Recurse -Force`.
- **Impact:** High-risk system modification commands bypass the high-risk approval classification.
- **Fix:** Expand regex list to include Unix and Windows destructive file management utilities.

### 86. Redactor Regex Misses High-Entropy API Keys
- **File:** `packages/agent-core/src/safety/redactor.ts`
- **Severity:** High
- **Defect:** Only matches standard prefix keys (e.g. `sk-`, `ghp_`); misses generic high-entropy base64 tokens and JWTs.
- **Impact:** Private tokens in logs or tool outputs are streamed to clients and persisted in transcripts.
- **Fix:** Add Shannon entropy scanner and JWT pattern matcher (`eyJ...`).

### 87. URL Redaction Misses Sensitive Query Parameters
- **File:** `packages/agent-core/src/safety/redactor.ts`
- **Severity:** High
- **Defect:** Does not redact sensitive query strings like `?token=...` or `?apiKey=...` in `fetch_url` logs.
- **Impact:** API secrets exposed in terminal and event feed outputs.
- **Fix:** Parse URLs and replace query values for sensitive keys (`token`, `key`, `secret`, `password`) with `[REDACTED]`.

### 88. Missing Rate Limiting on Task Creation Endpoint
- **File:** `packages/agent-core/src/server/live-server.ts:440`
- **Severity:** High
- **Defect:** POST `/api/runs` accepts unlimited requests with no rate limiting.
- **Impact:** A misbehaving script can spawn dozens of background tasks, exhausting machine resources.
- **Fix:** Add token-bucket rate limiter allowing maximum 5 runs per minute.

### 89. Permissive CORS Header Allows Local Agent Hijacking
- **File:** `packages/agent-core/src/server/live-server.ts:345`
- **Severity:** Critical
- **Defect:** `res.setHeader('Access-Control-Allow-Origin', '*')` is enabled globally.
- **Impact:** Any malicious website visited by the user in their browser can make background requests to `http://localhost:5000/api/runs` and execute arbitrary shell commands on their machine!
- **Fix:** Restrict CORS origin to `http://localhost:${this.port}` and explicit allowed origins; block external origins.

### 90. CSRF Vulnerability on Mutation Endpoints
- **File:** `packages/agent-core/src/server/live-server.ts:401, 511`
- **Severity:** Critical
- **Defect:** POST endpoints do not validate a custom header or CSRF token.
- **Impact:** Cross-origin form posts can trigger rollbacks or approve pending dangerous actions.
- **Fix:** Require custom header `X-Omega-Requested-With: true` or a session CSRF token.

### 91. Symlink Traversal Vulnerability in `read_file`
- **File:** `packages/agent-core/src/tools/read-file.ts`
- **Severity:** Critical
- **Defect:** Resolves path before checking symlinks; a symlink pointing to `/etc/passwd` or `C:\Windows` inside the workspace passes `resolveSafePath`.
- **Impact:** Agents can read arbitrary sensitive files outside the workspace via symlinks.
- **Fix:** Use `fs.realpath` and re-verify that the real target path is within the workspace boundary.

### 92. `delete_file` Symlink Deletion Target Ambiguity
- **File:** `packages/agent-core/src/tools/delete-file.ts:33`
- **Severity:** Medium
- **Defect:** `fs.unlink(resolved.path)` deletes the symlink itself without logging whether it was a link or a real file.
- **Impact:** Accidental deletion of symbolic links that breaks dependency structures.
- **Fix:** Check `fs.lstat` and explicitly state in output if a symlink was unlinked.

### 93. Unbounded File Creation Size in `create_file`
- **File:** `packages/agent-core/src/tools/create-file.ts`
- **Severity:** High
- **Defect:** No file size cap on the `content` string.
- **Impact:** A hallucinating model writing gigabytes of data can exhaust disk space.
- **Fix:** Enforce a maximum file creation limit (e.g. 5 MB) per tool invocation.

### 94. Missing Git Committer Signature in Shadow Git
- **File:** `packages/agent-core/src/checkpointing/checkpoint.ts:49-50`
- **Severity:** Low
- **Defect:** Shadow git commits use unverified local identity (`agent@omega.local`).
- **Impact:** If commits are exported to remote repositories, they fail signature verification.
- **Fix:** Allow configuring committer email and signing key in settings.

### 95. Unauthenticated Local HTTP Server Exposes Entire Machine
- **File:** `packages/agent-core/src/server/live-server.ts`
- **Severity:** High
- **Defect:** Server listens on all interfaces if bound to `0.0.0.0` with zero authentication.
- **Impact:** Other devices on the same Wi-Fi/local network can execute shell commands on the developer's computer.
- **Fix:** Explicitly bind server to `127.0.0.1` (localhost only) unless remote access flag is passed, and generate a local bearer token.

### 96. Subshell Bypass for Admin Blocked Commands
- **File:** `packages/agent-core/src/approval/engine.ts:243`
- **Severity:** High
- **Defect:** Regex only inspects top-level string; `sh -c "$(echo cm0gLXJmIC8= | base64 -d)"` bypasses blocked command patterns.
- **Impact:** Blacklisted commands can be executed via subshell indirection.
- **Fix:** Sandbox command execution environment and disable subshell invocations when command restrictions are active.

### 97. Missing Verification of `git` Binary on Host System
- **File:** `packages/agent-core/src/checkpointing/checkpoint.ts:48`
- **Severity:** High
- **Defect:** Assumes `git` is installed and available on PATH.
- **Impact:** On machines without Git, server crashes with cryptic `spawn git ENOENT` error on first mutating action.
- **Fix:** Check `git --version` on server startup; fail gracefully with installation instructions.

### 98. Risk Classifier Treats `npm install` as Low-Risk Build
- **File:** `packages/agent-core/src/safety/risk-classifier.ts`
- **Severity:** High
- **Defect:** Classifies package installation as standard build/test.
- **Impact:** `npm install` runs arbitrary post-install lifecycle scripts and makes network requests without triggering human approval.
- **Fix:** Classify package manager install commands (`npm install`, `pip install`, `cargo add`) as `HighRisk` network/mutating actions.

### 99. Insecure Temp File Creation in Sandbox Runner
- **File:** `packages/agent-core/src/sandbox/runner.ts`
- **Severity:** Medium
- **Defect:** Temporary configuration files use predictable filenames in the workspace directory.
- **Impact:** In multi-tenant or shared environments, predictable temp files allow symlink attacks.
- **Fix:** Use `os.tmpdir()` with cryptographic random suffixes (`fs.mkdtemp`).

### 100. Missing Content Security Policy (CSP) Header
- **File:** `packages/agent-core/src/server/live-server.ts:345`
- **Severity:** Critical
- **Defect:** Server does not set `Content-Security-Policy` header.
- **Impact:** Leaves dashboard open to inline script injection and external asset exfiltration.
- **Fix:** Set strict CSP: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; frame-src http://localhost:*;`.

### 101. Missing `X-Content-Type-Options: nosniff`
- **File:** `packages/agent-core/src/server/live-server.ts:345`
- **Severity:** Low
- **Defect:** Browser MIME-sniffing protection header is absent.
- **Impact:** Browsers may execute text files as HTML if content contains script tags.
- **Fix:** Set `res.setHeader('X-Content-Type-Options', 'nosniff')`.

### 102. Missing `X-Frame-Options: DENY` on Dashboard
- **File:** `packages/agent-core/src/server/live-server.ts:345`
- **Severity:** Medium
- **Defect:** Dashboard can be embedded inside external iframes.
- **Impact:** Vulnerable to clickjacking attacks.
- **Fix:** Set `res.setHeader('X-Frame-Options', 'DENY')`.

### 103. SSE Connection Leak on Client Abort
- **File:** `packages/agent-core/src/server/live-server.ts:489`
- **Severity:** High
- **Defect:** `req.on('close', ...)` deletes listener, but if socket closes abnormally without `close` event, listener remains in `this.eventListeners`.
- **Impact:** Inactive listeners accumulate in memory, causing event broadcast slowdowns.
- **Fix:** Also listen for `error` and `finish` events to ensure cleanup.

### 104. Approval Banner Lacks Pre-Decision Diff View
- **File:** `packages/dashboard/public/app.js:605`
- **Severity:** High
- **Defect:** When a file edit requires approval, the UI banner only displays the file path and tool name, but not the proposed patch lines.
- **Impact:** Users are forced to approve blind changes without knowing what code is being changed.
- **Fix:** Render side-by-side or unified diff preview directly inside the approval banner.

### 105. Rejection Feedback Discarded Without Explaining to Agent
- **File:** `packages/agent-core/src/agent-loop.ts:213`
- **Severity:** Medium
- **Defect:** When an approval is rejected, model receives generic string: `"Approval rejected"`.
- **Impact:** Model does not know *why* the user rejected the action and repeatedly attempts similar rejected actions.
- **Fix:** Allow user to provide optional rejection feedback string and pass it back in the tool result.

### 106. Missing Audit Logging of Approvals and Rejections
- **File:** `packages/agent-core/src/approval/engine.ts:173`
- **Severity:** High
- **Defect:** Approvals are only stored in volatile memory without persistent structured audit logs.
- **Impact:** Enterprise compliance and security teams cannot audit who approved what mutations.
- **Fix:** Write every approval decision to persistent audit log (`.omega/audit.jsonl`).

### 107. Concurrent File Edit Corruption (No File Locks)
- **File:** `packages/agent-core/src/tools/edit-file.ts`
- **Severity:** High
- **Defect:** Multiple subagents or parallel tasks editing the same file do not acquire read/write file locks.
- **Impact:** Race conditions lead to interleaved file content and corrupted source code.
- **Fix:** Implement in-memory advisory file locks during `edit_file` execution.

### 108. Environment Variable Tampering
- **File:** `packages/agent-core/src/tools/run-command.ts`
- **Severity:** High
- **Defect:** Commands can modify system configuration files (`.bashrc`, `.profile`) that persist outside the session.
- **Impact:** Malicious tasks establish persistence on the developer's workstation.
- **Fix:** Block writes to user home profile scripts and startup directories.

### 109. No Subprocess Resource Limits
- **File:** `packages/agent-core/src/tools/run-command.ts:48`
- **Severity:** High
- **Defect:** Spawned processes run with unlimited memory and CPU priority.
- **Impact:** A runaway script (e.g. fork bomb or memory-hogging compiler) crashes the host operating system.
- **Fix:** Impose max memory limits and lower process priority (`nice` on Unix).

### 110. Missing Detection of Recursive Directory Deletion
- **File:** `packages/agent-core/src/safety/risk-classifier.ts`
- **Severity:** Critical
- **Defect:** Does not classify Windows command `rmdir /s /q` or `rd /s /q` as high-risk destructive commands.
- **Impact:** Entire repository trees can be wiped without trigger of high-risk confirmation modal.
- **Fix:** Add Windows directory removal syntax to destructive command regex table.

---

## Category 4: Shadow Git, Checkpointing, Rollback & File Tooling (Issues 111–140)

### 111. Shadow Git Index Lock Contention
- **File:** `packages/agent-core/src/checkpointing/checkpoint.ts:71-79`
- **Severity:** High
- **Defect:** Rapid sequential calls to `createCheckpoint` execute concurrent `git add` and `git commit` commands.
- **Impact:** Git fails with `fatal: Unable to create '.git/index.lock': File exists`.
- **Fix:** Queue checkpoint creation requests through an asynchronous mutex chain.

### 112. Shadow Git Commits Massive `node_modules` If Workspace Has No Ignore
- **File:** `packages/agent-core/src/checkpointing/checkpoint.ts:71`
- **Severity:** Critical
- **Defect:** `await this.runGit('add -A')` stages everything in the workspace. If `.gitignore` is missing, it commits 100,000 files in `node_modules`.
- **Impact:** Checkpoint takes 45 seconds to create, freezes disk I/O, and inflates repository size to gigabytes.
- **Fix:** Automatically inject mandatory default excludes (`node_modules`, `.git`, `dist`, `.turbo`) into shadow git's `.git/info/exclude`.

### 113. `restoreCheckpoint` Untracked File Data Loss Bug
- **File:** `packages/agent-core/src/checkpointing/checkpoint.ts:153`
- **Severity:** Critical
- **Defect:** `restoreCheckpoint` executes `git clean -fd`.
- **Impact:** Permanently deletes any new untracked files created by the user during the session without recourse.
- **Fix:** Move untracked files to a backup stash directory before executing `git clean`.

### 114. Checkpoint Description Injection in Git CLI Arguments
- **File:** `packages/agent-core/src/checkpointing/checkpoint.ts:79`
- **Severity:** High
- **Defect:** `const commitMsg = ...; await this.runGit(`commit -m "${commitMsg.replace(/"/g, '\\"')}"`);`
- **Impact:** Double quotes are escaped, but backticks and `$` shell expansions can execute subcommands inside bash/zsh.
- **Fix:** Pass commit message via standard input (`git commit -F -`) or use argument arrays with `execFile`.

### 115. Checkpoint Tag Collision on Short UUID Clashes
- **File:** `packages/agent-core/src/checkpointing/checkpoint.ts:90`
- **Severity:** Medium
- **Defect:** `const tagName = `ckpt-${checkpointId.slice(0, 8)}`` uses only 8 characters of UUID.
- **Impact:** In large projects with thousands of checkpoints, 8-character prefix collisions cause tag overwrites (`tag -f`).
- **Fix:** Use full 36-character UUID or sequential timestamp prefix (`ckpt-${Date.now()}-${checkpointId.slice(0, 8)}`).

### 116. Shadow Git Commit History Accumulation (Repository Bloat)
- **File:** `packages/agent-core/src/checkpointing/checkpoint.ts`
- **Severity:** Medium
- **Defect:** Old shadow git commits are never garbage collected or pruned.
- **Impact:** `.omega-shadow-git` grows indefinitely, consuming gigabytes of disk space over weeks of usage.
- **Fix:** Implement automated maintenance: prune checkpoints older than 14 days and run `git gc --prune=now`.

### 117. `getDiff` Fails on Dirty Working Tree
- **File:** `packages/agent-core/src/checkpointing/checkpoint.ts:142`
- **Severity:** Medium
- **Defect:** Compares `fromCheckpoint.gitRef` against `'HEAD'`. If unstaged changes exist, `git diff` output does not match disk reality.
- **Impact:** The diff viewer displays incomplete or misleading code changes.
- **Fix:** Compare checkpoint ref against working tree directly using `git diff <ref> -- .`.

### 118. Duplicate Ignore Patterns Appended on Every Server Boot
- **File:** `packages/agent-core/src/checkpointing/checkpoint.ts:64`
- **Severity:** Low
- **Defect:** `await fs.appendFile(infoExclude, extraExcludes)` appends patterns repeatedly on every `initialize()` call.
- **Impact:** `.git/info/exclude` file grows to thousands of duplicate lines.
- **Fix:** Check if patterns already exist in file before appending, or overwrite idempotently.

### 119. Inability to Revert Individual Files (All-or-Nothing Rollback)
- **File:** `packages/agent-core/src/checkpointing/checkpoint.ts:147`
- **Severity:** High
- **Defect:** `restoreCheckpoint` checks out the entire workspace tree.
- **Impact:** Users cannot selectively revert a single buggy file edit while keeping other good changes.
- **Fix:** Add `restoreFile(checkpoint: Checkpoint, filePath: string)` method using `git checkout <ref> -- <path>`.

### 120. Checkpoint Initialization Without Valid Workspace Verification
- **File:** `packages/agent-core/src/checkpointing/checkpoint.ts:29`
- **Severity:** High
- **Defect:** Constructor does not verify that `workspacePath` exists or is a directory.
- **Impact:** Throws cryptic errors during deep tool execution if an invalid workspace path was configured.
- **Fix:** Validate directory existence in constructor with `fs.statSync`.

### 121. Multi-Occurrence Bug in `edit_file` Tool
- **File:** `packages/agent-core/src/tools/edit-file.ts`
- **Severity:** Critical
- **Defect:** Line replacement algorithm replaces only the first occurrence or crashes if target string appears multiple times without precise line bounds.
- **Impact:** Edits apply to the wrong function or wrong class in large files, corrupting source code.
- **Fix:** Require exact start/end line numbers or unambiguous unique anchor context.

### 122. `create_file` Overwrites Existing Files Without Warning
- **File:** `packages/agent-core/src/tools/create-file.ts`
- **Severity:** High
- **Defect:** If target file already exists, `create_file` silently overwrites it completely.
- **Impact:** Destroys pre-existing code without taking a specific pre-overwrite diff.
- **Fix:** Check if file exists; if present, require explicit `overwrite: true` parameter and log warning.

### 123. Out-of-Memory Crash on Reading Large Files
- **File:** `packages/agent-core/src/tools/read-file.ts`
- **Severity:** High
- **Defect:** `fs.readFile(path, 'utf8')` reads entire file into memory regardless of size.
- **Impact:** Attempting to read a 100MB sqlite database or log file crashes the Node.js process with heap exhaustion.
- **Fix:** Check file size first; if > 1MB, reject or return truncated slice with line range pagination.

### 124. Infinite Loop in `list_dir` on Circular Symlinks
- **File:** `packages/agent-core/src/tools/list-dir.ts`
- **Severity:** High
- **Defect:** Recursive directory traversal does not track visited inodes/paths.
- **Impact:** Circular directory symlinks cause infinite recursion and `Maximum call stack size exceeded` crashes.
- **Fix:** Track visited directory paths in a `Set<string>` and impose maximum recursion depth (default 5).

### 125. File Explorer API Lacks Pagination
- **File:** `packages/agent-core/src/server/live-server.ts`
- **Severity:** Medium
- **Defect:** Returns entire directory listing in a single JSON payload.
- **Impact:** Heavy payload lag on projects with thousands of files.
- **Fix:** Implement paginated tree loading: load directory contents on-demand when folders are expanded.

### 126. Missing Commit Author and Diff Stats in Checkpoints API
- **File:** `packages/agent-core/src/server/live-server.ts:392`
- **Severity:** Low
- **Defect:** `/api/checkpoints` returns only id, description, and timestamp.
- **Impact:** The UI cannot display "+12 / -4 lines" or modified file lists beside checkpoints.
- **Fix:** Include changed files list and hunk count in checkpoint metadata.

### 127. Rollback Does Not Notify Live Sandbox to Restart
- **File:** `packages/agent-core/src/server/live-server.ts:422`
- **Severity:** High
- **Defect:** After `restoreCheckpoint(target)` successfully reverts code on disk, it does not trigger dev-server rebuild.
- **Impact:** The live preview iframe continues displaying the broken post-mutation application state.
- **Fix:** Call `await this.sandboxRunner.restart()` immediately after successful rollback.

### 128. Broken Symlinks Cause Fatal Errors in Directory Scanner
- **File:** `packages/agent-core/src/tools/list-dir.ts`
- **Severity:** Medium
- **Defect:** Uses `fs.stat` instead of `fs.lstat`; broken symlinks throw `ENOENT` and terminate the directory walk.
- **Impact:** Agent cannot explore workspaces containing broken links.
- **Fix:** Use `fs.lstat` and gracefully mark broken links as `[broken symlink]`.

### 129. Windows Backslash Path Inconsistency in Tool Results
- **File:** `packages/agent-core/src/tools/`
- **Severity:** Medium
- **Defect:** Path operations produce Windows backslashes (`\`) on Windows and forward slashes (`/`) on POSIX.
- **Impact:** Breaks frontend string matching, tab highlighting, and cross-platform transcript portability.
- **Fix:** Normalize all output paths to forward slashes (`path.replace(/\\/g, '/')`).

### 130. Non-Atomic File Writes Risk Partial File Corruption
- **File:** `packages/agent-core/src/tools/create-file.ts`, `edit-file.ts`
- **Severity:** High
- **Defect:** Direct write to destination file. If server crashes mid-write, file is left with 0 bytes or half-written content.
- **Impact:** Irrecoverably corrupts source files during process termination.
- **Fix:** Write to temporary sibling file (`file.tmp.uuid`), then atomically rename via `fs.rename()`.

### 131. GPG Signing Requirement Hangs Shadow Git Commits
- **File:** `packages/agent-core/src/checkpointing/checkpoint.ts:79`
- **Severity:** High
- **Defect:** If developer's global git config sets `commit.gpgsign = true`, shadow git attempts to sign commits.
- **Impact:** `git commit` hangs waiting for GPG pinentry prompt in non-interactive background process.
- **Fix:** Pass `--no-gpg-sign` flag to all internal shadow git commit commands.

### 132. Synchronous `execAsync` Checkpoint Creation Blocks Server Event Loop
- **File:** `packages/agent-core/src/checkpointing/checkpoint.ts:152`
- **Severity:** Medium
- **Defect:** Heavy Git staging operations run through `exec`, blocking Node.js thread pool during massive tree commits.
- **Impact:** SSE streaming events stutter and freeze during checkpoint creation.
- **Fix:** Offload large git snapshotting tasks to worker thread or child process stream.

### 133. Checkpoint List Missing Visual Indicator for Current Checked-Out Ref
- **File:** `packages/dashboard/public/app.js:544`
- **Severity:** Low
- **Defect:** All checkpoints render with identical styling; user cannot tell which checkpoint is currently active.
- **Impact:** Confusing UI state after performing an undo.
- **Fix:** Highlight the active checkpoint row with an "Active" badge and distinct border.

### 134. Rollback Does Not Revert Agent Conversation Memory
- **File:** `packages/agent-core/src/server/live-server.ts:422`
- **Severity:** High
- **Defect:** Reverting a checkpoint reverts files on disk, but the agent's LLM conversation history still retains thoughts about the undone code.
- **Impact:** On the next turn, the agent assumes the reverted code is still present, leading to hallucinations.
- **Fix:** Truncate session steps and LLM conversation history back to the checkpoint's corresponding step ID.

### 135. Session Manager Does Not Persist Checkpoint Array to Disk
- **File:** `packages/agent-core/src/session/session.ts`
- **Severity:** High
- **Defect:** Checkpoint maps are stored in memory inside `CheckpointManager.checkpoints` and not saved in `session.json`.
- **Impact:** Restarting the server causes `/api/checkpoints` to return an empty array, orphaning past rollback points.
- **Fix:** Serialize `run.checkpoints` to disk on session save and re-populate `checkpoints` map on session load.

### 136. No Mechanism to Export Checkpoints to Standalone Git Branch
- **File:** `packages/agent-core/src/checkpointing/checkpoint.ts`
- **Severity:** Low
- **Defect:** Shadow git commits remain locked in `.omega-shadow-git`.
- **Impact:** Developers cannot push agent experiments to GitHub for team PR review.
- **Fix:** Add `exportToBranch(branchName: string)` method that pushes shadow commits to the primary git repository.

### 137. Missing Warning When Restoring Checkpoint Over Unsaved Work
- **File:** `packages/agent-core/src/server/live-server.ts:401`
- **Severity:** High
- **Defect:** Undo endpoint executes immediately without checking if the user made manual edits since the checkpoint.
- **Impact:** Silently overwrites manual user improvements.
- **Fix:** Inspect `git status --porcelain` before checkout; require `force: true` if manual uncommitted edits exist.

### 138. Shadow Git Placed Inside Workspace Causes Watcher Storms
- **File:** `packages/agent-core/src/checkpointing/checkpoint.ts:30`
- **Severity:** High
- **Defect:** Shadow git directory defaults to `<workspace>/.omega-shadow-git`.
- **Impact:** File watchers (Vite, webpack, IDE file watchers) detect thousands of `.git` internal object mutations and trigger hot-reload loops.
- **Fix:** Store shadow git in OS cache directory (`~/.omega/shadow-git/<workspace-hash>`) or ensure all watchers ignore `.omega-shadow-git`.

### 139. Rapid Multi-File Edits Trigger Multiple Hot-Reloads
- **File:** `packages/agent-core/src/sandbox/runner.ts`
- **Severity:** Medium
- **Defect:** If an agent creates 4 files in 200ms, the sandbox dev-server restarts 4 times consecutively.
- **Impact:** High CPU usage, port collisions, and flickering iframe reloads.
- **Fix:** Debounce sandbox file watcher restarts with a 500ms quiet window.

### 140. Inability to Restore to Initial "Day 0" Baseline
- **File:** `packages/agent-core/src/checkpointing/checkpoint.ts`
- **Severity:** Medium
- **Defect:** Checkpoints are created *before mutating tools*, but no initial checkpoint is recorded before the first prompt runs.
- **Impact:** User cannot return to the virgin state of the repo prior to starting the session.
- **Fix:** Automatically take baseline checkpoint `ckpt-baseline` upon initializing a new session.

---

## Category 5: Live Server, SSE Streaming, CLI & Protocol Contracts (Issues 141–170)

### 141. Schema Divergence Between Protocol Event Names and Core Event Types
- **File:** `packages/protocol/src/events/events.ts:17-35` vs `packages/agent-core/src/types.ts:470`
- **Severity:** Critical
- **Defect:** `@forge/protocol` defines dotted event types (`task.created`, `tool.called`, `diff.proposed`), while `agent-core` emits flat strings (`status`, `tool_call`, `diff`).
- **Impact:** Clients importing `@forge/protocol` event schemas fail validation when listening to the live SSE stream.
- **Fix:** Create a bidirectional event adapter mapping core events to standardized protocol event envelopes.

### 142. Missing SSE Keep-Alive Heartbeats
- **File:** `packages/agent-core/src/server/live-server.ts:471-493`
- **Severity:** High
- **Defect:** SSE stream sends events only when actions occur; no periodic `:ping\n\n` comments are sent during long model thinking periods.
- **Impact:** Proxies, load balancers, and browsers silently terminate the idle TCP connection after 30–60 seconds.
- **Fix:** Set up an interval sending `:keepalive\n\n` comment every 15 seconds.

### 143. Duplicate Event Flood on SSE Client Reconnection
- **File:** `packages/agent-core/src/server/live-server.ts:479-481`
- **Severity:** High
- **Defect:** When a client reconnects, the server blindly replays all 200 events from `recentEvents` history.
- **Impact:** The dashboard UI receives and re-renders duplicate cards, scrambling event counters and status timelines.
- **Fix:** Support `Last-Event-ID` header; only replay events with IDs greater than the client's last received ID.

### 144. POST `/api/runs` Missing Input Schema Validation
- **File:** `packages/agent-core/src/server/live-server.ts:440`
- **Severity:** Medium
- **Defect:** Only checks `typeof task !== 'string'`; does not validate payload against `TaskSchema` from `@forge/protocol`.
- **Impact:** Malformed options or unrecognized autonomy modes cause runtime exceptions deep in the agent loop.
- **Fix:** Validate request body using `zod` schema before accepting task.

### 145. Missing Batch Approval API Endpoint
- **File:** `packages/agent-core/src/server/live-server.ts:511`
- **Severity:** Medium
- **Defect:** Server only exposes `/api/approvals/:id/decide`. No endpoint exists to approve all pending items in one call.
- **Impact:** UI `#btn-approve-all` can only approve the currently active single item, not all queued approvals.
- **Fix:** Implement `POST /api/approvals/all` that resolves all pending approval requests in the queue.

### 146. `EADDRINUSE` Crash on Server Start
- **File:** `packages/agent-core/src/server/live-server.ts:300`
- **Severity:** High
- **Defect:** Server attempts to bind to configured port; if port is occupied, it rejects the promise and exits.
- **Impact:** If port 3000 is taken, the command fails instead of finding the next available port.
- **Fix:** Catch `EADDRINUSE` and retry automatically on `port + 1`, logging the bound port to the user.

### 147. CLI Does Not Clean Up Child Subprocesses on `SIGINT`
- **File:** `packages/cli/src/commands/serve.ts:40`
- **Severity:** High
- **Defect:** Pressing `Ctrl+C` exits the Node process immediately without invoking `server.stop()`.
- **Impact:** The background sandbox runner process continues running in the background, keeping port 3001 occupied.
- **Fix:** Register `process.on('SIGINT', async () => { await server.stop(); process.exit(0); })`.

### 148. CLI `run` Command Exits With Code 0 on Agent Failure
- **File:** `packages/cli/src/commands/run.ts:90`
- **Severity:** Critical
- **Defect:** When a run finishes with `RunStatus.Failed`, `executeRunCommand` does not set `process.exitCode = 1`.
- **Impact:** CI/CD pipelines incorporating `omega run "test and fix"` report green checkmarks even when the agent task failed!
- **Fix:** Check `run.status === RunStatus.Failed` and set `process.exitCode = 1`.

### 149. Protocol JSON-RPC Envelopes Missing Version Header
- **File:** `packages/agent-core/src/protocol/messages.ts:51`
- **Severity:** Low
- **Defect:** Emits notifications with method and params, but omits standard `jsonrpc: '2.0'` field.
- **Impact:** Strict JSON-RPC 2.0 clients reject the payload as invalid.
- **Fix:** Ensure all envelopes include `jsonrpc: '2.0'`.

### 150. Missing HTTP Asset Compression (Gzip / Brotli)
- **File:** `packages/agent-core/src/server/live-server.ts:600`
- **Severity:** Low
- **Defect:** Static dashboard files are served raw without compression.
- **Impact:** Unnecessary bandwidth consumption when serving large fonts and stylesheets.
- **Fix:** Add `zlib.createGzip()` compression stream when `Accept-Encoding: gzip` is present.

### 151. Inconsistent API Response Structures
- **File:** `packages/agent-core/src/server/live-server.ts`
- **Severity:** Medium
- **Defect:** Some endpoints return `{ success: true, restored: ... }`, others return `{ status: 'started' }`, and errors return `{ error: '...' }` instead of `{ code, message }`.
- **Impact:** Hard to write unified client API wrappers; violates PRD Part 4B Section 15.
- **Fix:** Normalize all API responses to `{ data: ... }` on success and `{ error: { code, message } }` on failure.

### 152. CLI Terminal Renderer Leaves ANSI Escape Codes in Piped Output
- **File:** `packages/cli/src/ui/renderer.ts:23`
- **Severity:** Low
- **Defect:** Color codes are always included even when `process.stdout.isTTY` is false.
- **Impact:** Pipping `omega run ... > output.log` fills log files with raw `\x1b[36m` escape characters.
- **Fix:** Strip ANSI colors when `!process.stdout.isTTY` or `process.env.NO_COLOR` is set.

### 153. `SmartLocalAgentProvider` Mock Logic Cannot Execute Dynamic Code
- **File:** `packages/agent-core/src/server/live-server.ts:50-147`
- **Severity:** High
- **Defect:** Provider uses hardcoded keyword matching (`if prompt.includes('status')`) instead of interacting with a local LLM (Ollama / Llama.cpp).
- **Impact:** Tasks that do not match the 4 hardcoded keywords fall back to a generic file listing.
- **Fix:** Connect `SmartLocalAgentProvider` to local OpenAI-compatible endpoints (`http://localhost:11434/v1`).

### 154. Model Client Gateway Lacks Token Streaming Support
- **File:** `packages/agent-core/src/model/client.ts`
- **Severity:** Medium
- **Defect:** Model client only supports unary `.complete()` requests.
- **Impact:** Dashboard must wait for entire multi-sentence reasoning blocks to complete before rendering anything.
- **Fix:** Add `.streamComplete()` method yielding chunks over an async generator.

### 155. `/api/dag` Returns Null Instead of Standard Empty Object
- **File:** `packages/agent-core/src/server/live-server.ts:535`
- **Severity:** Low
- **Defect:** Returns `{ dag: null }` before the first run starts.
- **Impact:** Client code expecting `dag.nodes` throws if not checking nullability.
- **Fix:** Return `{ dag: { progressPercent: 0, milestones: [], activeMilestoneId: null } }`.

### 156. Missing Dedicated Health Check Endpoint
- **File:** `packages/agent-core/src/server/live-server.ts`
- **Severity:** Low
- **Defect:** No `/healthz` or `/readyz` endpoint.
- **Impact:** Container orchestrators (Docker, Kubernetes) cannot verify server liveness without querying heavy `/api/status`.
- **Fix:** Add lightweight `GET /healthz` returning `200 OK` instantly.

### 157. `readJsonBody` Helper Vulnerable to Memory Exhaustion
- **File:** `packages/agent-core/src/server/live-server.ts:650`
- **Severity:** High
- **Defect:** Buffers incoming POST chunks without a maximum payload size check.
- **Impact:** An attacker posting a 500MB payload crashes the server with an OOM error.
- **Fix:** Impose 2MB maximum limit on incoming request bodies; abort with `413 Payload Too Large` if exceeded.

### 158. Missing `Cache-Control` Headers on Static Fonts and Images
- **File:** `packages/agent-core/src/server/live-server.ts:620`
- **Severity:** Low
- **Defect:** Serves font files with `Cache-Control: no-cache`.
- **Impact:** Browsers re-download 100KB WOFF2 fonts on every single page refresh.
- **Fix:** Set `Cache-Control: public, max-age=31536000, immutable` for assets under `/assets/`.

### 159. Incomplete MIME Type Map in Static File Server
- **File:** `packages/agent-core/src/server/live-server.ts:630`
- **Severity:** Medium
- **Defect:** Lacks MIME mapping for `.webp`, `.map`, and `.mjs`.
- **Impact:** Serving `.mjs` as `text/plain` blocks ES module execution in modern browsers.
- **Fix:** Ensure full MIME table: `{ '.mjs': 'application/javascript', '.webp': 'image/webp' }`.

### 160. CLI Ignores Project-Level `omega.config.json`
- **File:** `packages/cli/src/index.ts`
- **Severity:** Medium
- **Defect:** All configuration must be passed via command line flags; ignores workspace config files.
- **Impact:** Developers must type `--port 5000 --workspace ...` on every command.
- **Fix:** Check for and load `omega.config.json` or `.omega/config.json` on startup.

### 161. Unstructured `console.log` Logging in Server Core
- **File:** `packages/agent-core/src/server/live-server.ts`
- **Severity:** Low
- **Defect:** Uses raw `console.log` and `console.error` throughout.
- **Impact:** Cannot filter logs by level (DEBUG, INFO, WARN) or export structured JSON logs.
- **Fix:** Implement lightweight leveled logger (`[OMEGA-SERVER] [INFO] ...`).

### 162. No Custom LLM Endpoint Flag in CLI
- **File:** `packages/cli/src/index.ts:40`
- **Severity:** Medium
- **Defect:** No `--model-url` or `--api-key` CLI options available.
- **Impact:** Users cannot point the agent to their own private vLLM or OpenAI endpoint from the terminal.
- **Fix:** Add `--model-url <url>` and `--model-name <name>` CLI flags to `omega live` and `omega run`.

### 163. Inability to Resume Interrupted Session
- **File:** `packages/agent-core/src/server/live-server.ts:430`
- **Severity:** High
- **Defect:** `/api/session` only creates a new session if active session is missing; no endpoint to resume session by ID.
- **Impact:** If server crashes mid-task, user cannot resume the task context where it left off.
- **Fix:** Add `POST /api/session/resume` accepting `{ sessionId }`.

### 164. Server Shutdown Leaves SSE Sockets Open
- **File:** `packages/agent-core/src/server/live-server.ts:316`
- **Severity:** Medium
- **Defect:** `this.server.close()` stops accepting new connections but does not terminate active SSE streaming sockets.
- **Impact:** Process hangs for minutes during shutdown until TCP sockets time out.
- **Fix:** Track client sockets in a `Set<net.Socket>` and call `.destroy()` on server stop.

### 165. Uncaught Exception in Single SSE Listener Crashes Broadcast Loop
- **File:** `packages/agent-core/src/server/live-server.ts:330-336`
- **Severity:** High
- **Defect:** While a try-catch exists, if a disconnected socket write throws asynchronously, the unhandled error crashes the Node process.
- **Impact:** One dropped browser tab crashes the agent server for all other users.
- **Fix:** Attach `'error'` event handler to every SSE response object.

### 166. Missing Protocol Validation on Incoming RPC Notifications
- **File:** `packages/agent-core/src/protocol/transport.ts`
- **Severity:** Medium
- **Defect:** Dispatches JSON-RPC notifications without verifying required properties.
- **Impact:** Malformed messages cause runtime property access errors.
- **Fix:** Validate incoming messages using `JsonRpcNotificationSchema` from `@forge/protocol`.

### 167. Interactive Terminal Prompt Garbled by Background Logs
- **File:** `packages/cli/src/ui/renderer.ts`
- **Severity:** Medium
- **Defect:** When approval prompt is waiting for input (`[y/n]`), background log events print directly over the prompt.
- **Impact:** The approval question is scrambled and obscured.
- **Fix:** Pause log streaming while the interactive readline prompt is active, or use Ink raw-mode terminal clearing.

### 168. CLI Lacks Headless Daemon Execution Flag
- **File:** `packages/cli/src/index.ts:40`
- **Severity:** Low
- **Defect:** `omega live` always binds to the current terminal shell.
- **Impact:** Cannot be cleanly started as a systemd service or background daemon without extra wrappers.
- **Fix:** Add `--daemon` flag that forks the server into a detached child process.

### 169. Protocol Package Does Not Export JSON Schemas
- **File:** `packages/protocol/src/index.ts`
- **Severity:** Medium
- **Defect:** Exports TypeScript types and Zod schemas, but no static JSON Schema (`.json`) files.
- **Impact:** Python, Go, or Rust clients cannot validate protocol messages without re-implementing schemas.
- **Fix:** Add build script generating standard JSON Schema artifacts using `zod-to-json-schema`.

### 170. Sandbox Port Collision With User Backend
- **File:** `packages/agent-core/src/sandbox/runner.ts:188`
- **Severity:** High
- **Defect:** Port 3001 is hardcoded as default sandbox port.
- **Impact:** If the repository being edited by the agent is itself a backend service wanting port 3001, a collision occurs.
- **Fix:** Detect available ports dynamically starting from 3001 upwards.

---

## Category 6: Enterprise Governance, RBAC, Reliability, Testing & Build Pipeline (Issues 171–200)

### 171. Missing Automated Tests for Multi-Agent Coordinator DAG Iteration
- **File:** `packages/agent-core/tests/`
- **Severity:** High
- **Defect:** `packages/agent-core/tests/agent-core.test.ts` only tests basic tools and approvals; zero tests exist for `MultiAgentCoordinator`.
- **Impact:** Regressions in multi-agent handoffs or milestone iteration escape detection in CI.
- **Fix:** Add unit test suite mocking LLM responses and asserting DAG progression through all 4 roles.

### 172. Missing Tests for Sandbox Runner Process Lifecycle
- **File:** `packages/agent-core/tests/`
- **Severity:** High
- **Defect:** Sandbox runner boot, log streaming, and restart logic has zero test coverage.
- **Impact:** Changes to dev-server supervision can silently break live preview.
- **Fix:** Add test suite validating sandbox startup, healthcheck pinging, and clean shutdown.

### 173. Missing Tests for Auto-Healer Error Parsing
- **File:** `packages/agent-core/tests/`
- **Severity:** High
- **Defect:** No tests verify that TypeScript compiler error output is correctly parsed and passed to the repair prompt.
- **Impact:** Subtle regex flaws in error extraction prevent auto-healing from diagnosing defects.
- **Fix:** Unit test `AutoHealer` against sample `tsc` and `vitest` failure output fixtures.

### 174. Monorepo Package Scopes Still Use `@forge/*`
- **File:** `package.json`, `packages/*/package.json`
- **Severity:** High
- **Defect:** Packages are still scoped as `@forge/agent-core`, `@forge/cli`, `@forge/dashboard`, `@forge/protocol`.
- **Impact:** Violates long-term product branding; creates confusion between brand name (Omega) and package names.
- **Fix:** Prepare Phase V10 migration plan to rename scopes to `@omega/*` with alias redirects.

### 175. Turborepo Output Cache Warning on Dashboard Build
- **File:** `turbo.json`, `packages/dashboard/package.json`
- **Severity:** Low
- **Defect:** Turbo prints warning: `WARNING no output files found for task @forge/dashboard#build`.
- **Impact:** Build results for dashboard cannot be cached by Turborepo remote cache.
- **Fix:** Declare `"outputs": ["public/**"]` under `dashboard#build` in `turbo.json`.

### 176. `ui-contract.mjs` Checks DOM Presence Only, Not Event Handlers
- **File:** `packages/dashboard/tests/ui-contract.mjs`
- **Severity:** Medium
- **Defect:** Contract test uses regex on HTML files to verify IDs exist, but does not verify that click listeners are bound.
- **Impact:** A button can exist in the DOM with the correct ID while its click handler was accidentally deleted in JS.
- **Fix:** Use Playwright or jsdom to simulate button clicks and verify handler execution.

### 177. Lack of End-to-End Task Lifecycle Integration Test
- **File:** `packages/dashboard/tests/`
- **Severity:** High
- **Defect:** No automated test exercises the complete flow: Dispatch Task -> Approval Required -> User Approves -> Code Edited -> Checkpoint Created.
- **Impact:** Critical integration bugs between server, client, and tools are discovered only via manual testing.
- **Fix:** Add Playwright end-to-end test suite executing a complete mock run.

### 178. TypeScript Configurations Allow Implicit `any` in Test Files
- **File:** `packages/protocol/tsconfig.json`, `packages/agent-core/tsconfig.json`
- **Severity:** Low
- **Defect:** Test directories have relaxed typing rules.
- **Impact:** Type errors in test assertions slip through compiler checks.
- **Fix:** Enable `"noImplicitAny": true` and `"strict": true` globally across all test files.

### 179. Inconsistent Code Formatting Across Packages
- **File:** Root directory
- **Severity:** Low
- **Defect:** No root `.prettierrc` or shared ESLint configuration.
- **Impact:** File diffs contain whitespace and quote style churn across different contributors.
- **Fix:** Add root Prettier and ESLint configs with pre-commit formatting hook.

### 180. Missing Pre-Commit Hooks for Brand & Contract Checks
- **File:** `.husky/` or `.git/hooks/`
- **Severity:** Medium
- **Defect:** `check-brand.mjs` and `ui-contract.mjs` must be run manually; not enforced on `git commit`.
- **Impact:** Developers can accidentally commit "Forge" brand text or delete protected HTML IDs.
- **Fix:** Install `husky` and configure pre-commit hook running contract and brand validation.

### 181. Loose Dependency Version Ranges in `package.json`
- **File:** `packages/agent-core/package.json`, `packages/cli/package.json`
- **Severity:** Medium
- **Defect:** Dependencies specify caret ranges (e.g. `^12.1.0`, `^20.17.0`).
- **Impact:** Upstream minor releases can introduce breaking changes or security vulnerabilities unpredictably.
- **Fix:** Pin dependencies to exact versions or maintain verified `package-lock.json`.

### 182. Zero Windows vs Unix Shell Execution Test Matrix
- **File:** `packages/agent-core/tests/`
- **Severity:** High
- **Defect:** Tests run only on host platform; no matrix CI tests Windows PowerShell / cmd.exe vs Linux bash.
- **Impact:** Path separator or shell quoting bugs break on Windows while passing on Linux.
- **Fix:** Add GitHub Actions CI workflow running test matrix on `ubuntu-latest` and `windows-latest`.

### 183. Missing Automated Latency and Memory Benchmarks
- **File:** Root directory
- **Severity:** Low
- **Defect:** No performance benchmark tracking agent loop execution time or memory footprint.
- **Impact:** Performance degradations are not noticed until users experience sluggish UI.
- **Fix:** Add benchmark script measuring iterations per second and heap usage.

### 184. Sandbox Dev-Server Lacks Process Isolation
- **File:** `packages/agent-core/src/sandbox/runner.ts:140`
- **Severity:** Critical
- **Defect:** The user application dev-server is spawned as a direct child of the agent process on the host OS.
- **Impact:** Vulnerable or malicious user applications can compromise the host machine.
- **Fix:** Provide optional containerized sandbox execution (Docker / Podman / WASM).

### 185. Abandoned Shadow Git Branches Not Cleaned Up
- **File:** `packages/agent-core/src/checkpointing/checkpoint.ts`
- **Severity:** Low
- **Defect:** Cancelled or deleted tasks leave tags and refs in `.omega-shadow-git`.
- **Impact:** Tag list bloats over time.
- **Fix:** Add `cleanupTaskCheckpoints(runId: RunId)` to prune tags when a task is purged.

### 186. Enterprise SSO Endpoints Defined in Protocol but Not Implemented
- **File:** `packages/protocol/src/entities/organization.ts`, `live-server.ts`
- **Severity:** High
- **Defect:** PRD Part 4B Section 16/21 specifies SSO endpoints (`/api/sso`, `/api/auth/sso/start`), but live server does not route them.
- **Impact:** Enterprise users cannot configure SAML/OIDC authentication.
- **Fix:** Implement SSO routes in Track B backend following PRD Section 21 specification.

### 187. Organization & Member RBAC Roles Not Enforced
- **File:** `packages/agent-core/src/server/live-server.ts`
- **Severity:** High
- **Defect:** Roles (`owner`, `admin`, `member`, `viewer`) defined in protocol are ignored by server endpoints.
- **Impact:** A `viewer` can trigger destructive rollbacks or dispatch expensive agent tasks.
- **Fix:** Add authorization middleware verifying user role against requested action (PRD Section 20 table).

### 188. Audit Log Protocol Schema Has No Persistent Storage
- **File:** `packages/protocol/src/entities/audit.ts`
- **Severity:** Medium
- **Defect:** `AuditEventSchema` is defined in protocol, but no database table or storage engine persists events.
- **Impact:** Audit logs cannot be queried, filtered, or exported to CSV/JSON.
- **Fix:** Implement persistent SQLite audit storage in `.omega/audit.db`.

### 189. Autonomy Policy Limits Not Enforced in Agent Loop
- **File:** `packages/protocol/src/entities/policy.ts`, `agent-loop.ts`
- **Severity:** High
- **Defect:** Policy caps (e.g. `maxAutonomy: 'L1'`, `monthlyBudgetUsd: 100`) have no enforcement logic in the agent execution loop.
- **Impact:** Agents can exceed team spending limits or bypass autonomy restrictions.
- **Fix:** Intercept every tool call and query against active `Policy` constraints.

### 190. Memory Items Schema Lacks Vector Retrieval System
- **File:** `packages/protocol/src/entities/memory.ts`
- **Severity:** Medium
- **Defect:** Memory items entity exists, but there is no embedding generator or semantic search engine to recall relevant memories.
- **Impact:** Past decisions and conventions cannot be dynamically injected into task prompts.
- **Fix:** Integrate local vector store (sqlite-vss or chromadb) for memory recall.

### 191. Usage and Cost Metrics Not Tracked by Project or User
- **File:** `packages/agent-core/src/server/live-server.ts`
- **Severity:** Medium
- **Defect:** Server does not record per-user or per-project token consumption.
- **Impact:** Teams cannot perform chargebacks or monitor project costs.
- **Fix:** Store daily usage records matching `UsageRow` schema in local database.

### 192. Missing Automated Session Backup Mechanism
- **File:** `packages/agent-core/src/session/session.ts`
- **Severity:** Low
- **Defect:** `.omega/sessions` files are stored as plain JSON without rotation or backups.
- **Impact:** Hardware crashes or disk errors corrupt active session state.
- **Fix:** Write session files atomically and keep a `.bak` backup copy.

### 193. Disaster Recovery Documentation Missing for Corrupted Shadow Git
- **File:** `README.md`, `docs/`
- **Severity:** Low
- **Defect:** No instructions explain what to do if `.omega-shadow-git` index is corrupted.
- **Impact:** Users are stuck if git locks or corruption prevents checkpoints from working.
- **Fix:** Add troubleshooting guide explaining how to safely reset shadow git without losing workspace files.

### 194. CLI Lacks Built-In Version Update Command
- **File:** `packages/cli/src/index.ts`
- **Severity:** Low
- **Defect:** No `omega update` command to check for new releases.
- **Impact:** Users stay on outdated versions with known bugs.
- **Fix:** Add update checker comparing package version against npm registry on boot.

### 195. Missing Docker and Container Deployment Assets
- **File:** Root directory
- **Severity:** Low
- **Defect:** No `Dockerfile` or `docker-compose.yml` for running Omega in containerized environments.
- **Impact:** Hard to deploy on headless remote servers or cloud VMs.
- **Fix:** Provide multi-stage Dockerfile bundling Node 20 and git.

### 196. Single-Workspace Limitation (No Multi-Project Switcher)
- **File:** `packages/agent-core/src/server/live-server.ts:151`
- **Severity:** High
- **Defect:** Live server is bound to a single `workspacePath` at startup.
- **Impact:** Users must terminate the server and reboot it with a different flag to work on another project.
- **Fix:** Implement multi-workspace management: allow switching active project directory via `/api/projects`.

### 197. Inability to Mock Tools for Offline Development
- **File:** `packages/agent-core/src/tools/registry.ts`
- **Severity:** Low
- **Defect:** No mock mode for tools.
- **Impact:** Testing agent loops executes real disk mutations or shell commands.
- **Fix:** Add `mockMode: boolean` to `ToolRegistry` returning canned fixtures during tests.

### 198. Missing Telemetry Opt-Out Setting
- **File:** `packages/dashboard/public/index.html`
- **Severity:** Low
- **Defect:** No settings toggle for analytics/telemetry as mandated by PRD Section 24.
- **Impact:** Enterprise users cannot verify privacy guarantees.
- **Fix:** Add privacy settings toggle in dashboard storing preference in `localStorage`.

### 199. Missing Node.js Runtime Version Check on Boot
- **File:** `packages/cli/src/index.ts:1`
- **Severity:** Medium
- **Defect:** Does not verify that host Node.js version is `>= 20.0.0` before running.
- **Impact:** Users on Node 16/18 experience syntax crashes due to missing global `fetch` or ES features.
- **Fix:** Add early check: `if (parseInt(process.versions.node) < 20) { console.error('Node 20+ required'); process.exit(1); }`.

### 200. Lack of OpenAPI 3.0 / Swagger Specification
- **File:** `packages/agent-core/src/server/live-server.ts`
- **Severity:** Medium
- **Defect:** API routes are defined only in imperative code; no machine-readable OpenAPI spec exists.
- **Impact:** Third-party integrations and client SDK generators cannot discover or validate endpoints automatically.
- **Fix:** Generate and serve `openapi.json` from `@forge/protocol` definitions at `/api/docs`.

---

## Action Plan & Immediate Prioritization

1. **Immediate P0 Fixes (Done / In Progress):**
   - Clean up top navigation bar clutter (Issue #1): Move contextual workspace pills into the Studio toolbar; maintain a tranquil 3-element navbar.
   - Sanitize all event feed and DAG milestone rendering (Issues #2, #3, #29) to eliminate stored XSS vectors.
   - Enforce nested path checks in `resolveSafePath` (Issue #78) to eliminate `.env` credential leak bypasses.
   - Wrap tool argument `JSON.parse` calls (Issues #41, #42) in safe exception guards.
   - Replace blocking `alert()` calls (Issue #5) and verify HTTP responses in `decideApproval` (Issue #6).

2. **Phase V2 Transition:**
   - Implement hash router (`#/path`), responsive sidebar shell, and page templates following the 200-issue remediation specifications.
