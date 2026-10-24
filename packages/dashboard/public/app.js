/**
 * Omega Studio — Autonomous Software Engineering Agent Dashboard
 * Client Application Logic
 */

// ── Storage Migration (Phase V1 Compatibility) ──────────────────────────────
(function migrateLocalStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && (key.startsWith('forge_') || key.startsWith('forge:'))) {
        const newKey = key.replace(/^forge([_:])/, 'omega$1');
        if (localStorage.getItem(newKey) === null) {
          localStorage.setItem(newKey, localStorage.getItem(key));
        }
      }
    }
  } catch (_e) {
    // Storage access may be restricted in some environments
  }
})();

// ── Studio State ────────────────────────────────────────────────────────────
let activeApprovalId = null;
let eventSource = null;
let eventCount = 0;
let currentDag = null;
let currentRole = 'orchestrator';
let selectedFile = null;
let autoScrollTerminal = true;
let sandboxUrl = 'http://localhost:3001/';

// Role configurations (Icons, display names)
const ROLE_CONFIG = {
  orchestrator: { name: 'Lead Orchestrator', icon: '👑', pillClass: 'orchestrator' },
  architect: { name: 'System Architect', icon: '📐', pillClass: 'architect' },
  developer: { name: 'Fullstack Developer', icon: '⚡', pillClass: 'developer' },
  qa: { name: 'QA Auto-Healer', icon: '🛡️', pillClass: 'qa' },
};

// ── DOM References ──────────────────────────────────────────────────────────
const taskInput = document.getElementById('task-input');
const btnRunTask = document.getElementById('btn-run-task');
const eventsFeed = document.getElementById('events-feed');
const btnClearFeed = document.getElementById('btn-clear-feed');
const feedCount = document.getElementById('feed-count');
const taskStatusHint = document.getElementById('task-status-hint');

// Top Navigation & Badges
const navAgentBadge = document.getElementById('nav-agent-badge');
const agentAvatarIcon = document.getElementById('agent-avatar-icon');
const activeAgentRole = document.getElementById('active-agent-role');
const stackLabel = document.getElementById('stack-label');
const sandboxBadgeUrl = document.getElementById('sandbox-badge-url');
const btnReloadSandboxTop = document.getElementById('btn-reload-sandbox-top');
const workspaceDisplay = document.getElementById('workspace-path-display');
const statSkillsCount = document.getElementById('stat-skills-count');
const statToolsCount = document.getElementById('stat-tools-count');
const statCheckpointsCount = document.getElementById('stat-checkpoints-count');
const tabCkptBadge = document.getElementById('tab-ckpt-badge');
const btnQuickUndo = document.getElementById('btn-quick-undo');
const btnQuickUndoTab = document.getElementById('btn-quick-undo-tab');

// DAG Milestone References
const dagProgressBadge = document.getElementById('dag-progress-badge');
const dagProgressBar = document.getElementById('dag-progress-bar');
const dagMilestonesContainer = document.getElementById('dag-milestones-container');

// Approval Banner
const approvalBanner = document.getElementById('approval-banner');
const approvalRiskBadge = document.getElementById('approval-risk-badge');
const approvalDesc = document.getElementById('approval-desc');
const approvalToolName = document.getElementById('approval-tool-name');
const approvalArgsPre = document.getElementById('approval-args-pre');
const btnApprove = document.getElementById('btn-approve');
const btnApproveAll = document.getElementById('btn-approve-all');
const btnReject = document.getElementById('btn-reject');

// Right Pane Preview & Sandbox
const sandboxIframe = document.getElementById('sandbox-iframe');
const iframeOverlay = document.getElementById('iframe-overlay');
const iframeOverlayText = document.getElementById('iframe-overlay-text');
const iframeViewportWrapper = document.getElementById('iframe-viewport-wrapper');
const sandboxUrlInput = document.getElementById('sandbox-url-input');
const btnRefreshIframe = document.getElementById('btn-refresh-iframe');
const btnOpenPreviewTab = document.getElementById('btn-open-preview-tab');
const sandboxStatusLabel = document.getElementById('sandbox-status-label');

// Right Pane File Explorer & Code Viewer
const workspaceFileTree = document.getElementById('workspace-file-tree');
const btnRefreshFiles = document.getElementById('btn-refresh-files');
const codeFilePath = document.getElementById('code-file-path');
const codeFileSize = document.getElementById('code-file-size');
const codeViewerContent = document.getElementById('code-viewer-content');
const btnCopyCode = document.getElementById('btn-copy-code');

// Right Pane Terminal
const terminalStreamPre = document.getElementById('terminal-stream-pre');
const terminalStreamContainer = document.getElementById('terminal-stream-container');
const chkAutoScroll = document.getElementById('chk-auto-scroll');
const btnClearTerminal = document.getElementById('btn-clear-terminal');

// ── Application Initialization ──────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  setupRightTabs();
  setupViewportButtons();
  setupQuickChips();
  setupEventListeners();
  loadInitialData();
  connectEventStream();
  loadWorkspaceFiles();
  pollSandboxStatus();
});

// Setup Right Pane Tabs
function setupRightTabs() {
  const tabButtons = document.querySelectorAll('.r-tab-btn');
  tabButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      tabButtons.forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.r-pane').forEach(p => p.classList.remove('active'));

      btn.classList.add('active');
      const targetId = btn.getAttribute('data-tab');
      const targetPane = document.getElementById(targetId);
      if (targetPane) targetPane.classList.add('active');

      if (targetId === 'tab-explorer' && (!workspaceFileTree.children.length || workspaceFileTree.querySelector('.loading-state'))) {
        loadWorkspaceFiles();
      }
      if (targetId === 'tab-checkpoints') {
        loadCheckpoints();
      }
    });
  });
}

// Setup Viewport Buttons (Desktop, Tablet, Mobile)
function setupViewportButtons() {
  const vpButtons = document.querySelectorAll('.vp-btn');
  vpButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      vpButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      const vp = btn.getAttribute('data-vp');
      iframeViewportWrapper.className = `iframe-viewport-wrapper ${vp}`;
    });
  });
}

// Setup Quick Action Chips
function setupQuickChips() {
  document.querySelectorAll('.chip').forEach(chip => {
    chip.addEventListener('click', () => {
      const taskText = chip.getAttribute('data-task');
      taskInput.value = taskText;
      updateTechStackBadgeFromPrompt(taskText);
      taskInput.focus();
    });
  });

  taskInput.addEventListener('input', () => {
    updateTechStackBadgeFromPrompt(taskInput.value);
  });
}

function updateTechStackBadgeFromPrompt(prompt) {
  const lower = prompt.toLowerCase();
  let stack = 'React + TypeScript + SQLite';
  if (lower.includes('next') || lower.includes('next.js')) {
    stack = 'Next.js + TypeScript + Tailwind';
  } else if (lower.includes('vue')) {
    stack = 'Vue 3 + Vite + Pinia';
  } else if (lower.includes('express')) {
    stack = 'React + Express + SQLite';
  } else if (lower.includes('python') || lower.includes('fastapi')) {
    stack = 'FastAPI + Python + React';
  }
  stackLabel.textContent = stack;
}

// Setup Event Listeners
function setupEventListeners() {
  btnRunTask.addEventListener('click', handleRunTask);

  taskInput.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      handleRunTask();
    }
  });

  btnClearFeed.addEventListener('click', () => {
    eventsFeed.innerHTML = '';
    eventCount = 0;
    updateFeedCount();
  });

  btnApprove.addEventListener('click', () => decideApproval('approved'));
  btnApproveAll.addEventListener('click', () => decideApproval('approved_all'));
  btnReject.addEventListener('click', () => decideApproval('rejected'));

  if (btnQuickUndo) btnQuickUndo.addEventListener('click', handleQuickUndo);
  if (btnQuickUndoTab) btnQuickUndoTab.addEventListener('click', handleQuickUndo);

  // Sandbox controls
  btnRefreshIframe.addEventListener('click', reloadSandboxIframe);
  if (btnReloadSandboxTop) btnReloadSandboxTop.addEventListener('click', reloadSandboxIframe);

  // File explorer controls
  btnRefreshFiles.addEventListener('click', loadWorkspaceFiles);
  btnCopyCode.addEventListener('click', handleCopyCode);

  // Terminal controls
  btnClearTerminal.addEventListener('click', () => {
    terminalStreamPre.textContent = '';
  });

  chkAutoScroll.addEventListener('change', (e) => {
    autoScrollTerminal = e.target.checked;
  });
}

// Reload Sandbox Iframe
function reloadSandboxIframe() {
  const currSrc = sandboxIframe.src;
  sandboxIframe.src = 'about:blank';
  setTimeout(() => {
    sandboxIframe.src = currSrc || sandboxUrl;
  }, 100);
}

// ── Initial Data Loading ────────────────────────────────────────────────────
async function loadInitialData() {
  try {
    const res = await fetch('/api/status');
    const data = await res.json();
    if (data.workspace) {
      workspaceDisplay.textContent = data.workspace;
    }
    statSkillsCount.textContent = data.activeSkillsCount || 18;
    statToolsCount.textContent = data.activeToolsCount || 10;
  } catch (err) {
    console.warn('Failed to load initial server status:', err);
  }

  // Load DAG if already present
  try {
    const dagRes = await fetch('/api/dag');
    const dagData = await dagRes.json();
    if (dagData.dag) {
      updateTaskDag(dagData.dag);
    }
  } catch {
    // dag not yet initialized
  }

  loadCheckpoints();
}

// ── Real-Time Event Stream (SSE) ────────────────────────────────────────────
function connectEventStream() {
  if (eventSource) eventSource.close();

  eventSource = new EventSource('/api/events');

  eventSource.onmessage = (event) => {
    try {
      const data = JSON.parse(event.data);
      handleServerEvent(data);
    } catch (err) {
      console.error('Error parsing SSE event:', err);
    }
  };

  eventSource.onerror = () => {
    setTimeout(connectEventStream, 3000);
  };
}

function handleServerEvent(evt) {
  eventCount++;
  updateFeedCount();

  switch (evt.type) {
    case 'subagent_transition':
      handleSubagentTransition(evt);
      break;

    case 'task_dag_update':
      if (evt.dag) updateTaskDag(evt.dag);
      break;

    case 'terminal_log':
      appendTerminalLog(evt.data, evt.stream);
      break;

    case 'sandbox_status':
      updateSandboxStatus(evt.status, evt.port, evt.url);
      break;

    case 'approval_request':
      showApprovalBanner(evt);
      renderEventCard(evt);
      break;

    case 'status':
    case 'message':
    case 'tool_call':
    case 'diff':
    case 'error':
    case 'done':
      renderEventCard(evt);
      break;
  }
}

// ── Subagent Role Transitions ───────────────────────────────────────────────
function handleSubagentTransition(evt) {
  const role = evt.toRole || 'orchestrator';
  currentRole = role;
  const cfg = ROLE_CONFIG[role] || ROLE_CONFIG.orchestrator;

  agentAvatarIcon.textContent = cfg.icon;
  activeAgentRole.textContent = cfg.name;

  // Add notification in events feed
  const item = document.createElement('div');
  item.className = 'event-item';
  item.innerHTML = `
    <div class="event-item-meta">
      <span class="role-avatar-pill ${cfg.pillClass}">${cfg.icon} ${cfg.name}</span>
      <span class="phase-pill phase-plan">ROLE ACTIVE</span>
      <span class="event-stamp">${new Date().toLocaleTimeString()}</span>
    </div>
    <div class="event-item-text">
      <strong>Active Subagent:</strong> ${escapeHtml(cfg.name)} now driving task: <em>"${escapeHtml(evt.taskId || 'Current milestone')}"</em>
    </div>
  `;
  eventsFeed.appendChild(item);
  eventsFeed.scrollTop = eventsFeed.scrollHeight;
}

// ── Task DAG / Milestone Plan Rendering ─────────────────────────────────────
function updateTaskDag(dag) {
  currentDag = dag;
  if (!dag || !dag.nodes) return;

  const total = dag.nodes.length;
  const completed = dag.nodes.filter(n => n.status === 'completed').length;
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

  dagProgressBadge.textContent = `${completed} / ${total} Complete`;
  dagProgressBar.style.width = `${pct}%`;

  dagMilestonesContainer.innerHTML = dag.nodes.map(node => {
    const roleCfg = ROLE_CONFIG[node.role] || ROLE_CONFIG.developer;
    const statusClass = node.status; // pending, in_progress, completed, failed
    let icon = roleCfg.icon;
    if (node.status === 'completed') icon = '✅';
    if (node.status === 'failed') icon = '❌';
    if (node.status === 'in_progress') icon = '🌀';

    return `
      <div class="milestone-node ${statusClass}" id="node-${node.id}">
        <div class="node-status-icon">${icon}</div>
        <div class="node-details">
          <div class="node-title-row">
            <span class="node-name">${escapeHtml(node.title)}</span>
            <span class="role-pill ${roleCfg.pillClass}">${roleCfg.name.split(' ')[0]}</span>
          </div>
          <span class="node-desc">${escapeHtml(node.description || '')}</span>
        </div>
        <span class="node-state-pill">${capitalize(node.status)}</span>
      </div>
    `;
  }).join('');
}

// ── Sandbox Server Supervision & Iframe ─────────────────────────────────────
function updateSandboxStatus(status, port, url) {
  if (url) sandboxUrl = url;
  if (sandboxUrlInput) sandboxUrlInput.value = sandboxUrl;
  if (sandboxBadgeUrl) sandboxBadgeUrl.textContent = `Live: :${port || 3001}`;

  if (status === 'running') {
    sandboxStatusLabel.textContent = `Sandbox Online (:3001)`;
    iframeOverlay.classList.add('hidden');
    // Ensure iframe points to live sandbox
    if (sandboxIframe.src !== sandboxUrl) {
      sandboxIframe.src = sandboxUrl;
    }
  } else if (status === 'rebuilding' || status === 'starting') {
    sandboxStatusLabel.textContent = `Sandbox ${capitalize(status)}...`;
    iframeOverlayText.textContent = `Sandbox server is ${status}...`;
    iframeOverlay.classList.remove('hidden');
  } else if (status === 'error') {
    sandboxStatusLabel.textContent = `Sandbox Error`;
    iframeOverlayText.textContent = `Sandbox dev server error. Auto-healing loop active...`;
    iframeOverlay.classList.remove('hidden');
  } else {
    sandboxStatusLabel.textContent = `Sandbox Stopped`;
  }
}

async function pollSandboxStatus() {
  try {
    const res = await fetch('/api/sandbox/status');
    const data = await res.json();
    if (data.status) {
      updateSandboxStatus(data.status, data.port, data.url);
    }
  } catch {
    // server not yet started
  }
}

// ── Terminal & Server Log Streaming ─────────────────────────────────────────
function appendTerminalLog(text, stream) {
  if (!text) return;
  const isErr = stream === 'stderr';
  const color = isErr ? '#f87171' : '#38bdf8';

  const span = document.createElement('span');
  span.style.color = color;
  span.textContent = text;

  terminalStreamPre.appendChild(span);

  if (autoScrollTerminal) {
    terminalStreamContainer.scrollTop = terminalStreamContainer.scrollHeight;
  }
}

// ── Workspace File Explorer & Code Viewer ───────────────────────────────────
async function loadWorkspaceFiles() {
  try {
    const res = await fetch('/api/workspace/files');
    const data = await res.json();
    const files = data.files || [];

    if (files.length === 0) {
      workspaceFileTree.innerHTML = '<div class="empty-state">No files generated yet.</div>';
      return;
    }

    workspaceFileTree.innerHTML = files.map(item => {
      const isDir = item.type === 'dir';
      const icon = isDir ? '📁' : getFileIcon(item.name);
      const sizeStr = item.size ? formatBytes(item.size) : '';

      return `
        <div class="tree-item ${isDir ? 'dir' : 'file'}" data-path="${escapeHtml(item.path)}">
          <span class="tree-item-icon">${icon}</span>
          <span class="tree-item-name">${escapeHtml(item.name)}</span>
          <span class="tree-item-size">${sizeStr}</span>
        </div>
      `;
    }).join('');

    // Wire click events
    workspaceFileTree.querySelectorAll('.tree-item.file').forEach(el => {
      el.addEventListener('click', () => {
        const filePath = el.getAttribute('data-path');
        openWorkspaceFile(filePath, el);
      });
    });
  } catch (err) {
    workspaceFileTree.innerHTML = '<div class="empty-state">Failed to load workspace files.</div>';
  }
}

async function openWorkspaceFile(filePath, clickedEl) {
  workspaceFileTree.querySelectorAll('.tree-item').forEach(e => e.classList.remove('active'));
  if (clickedEl) clickedEl.classList.add('active');

  codeFilePath.textContent = filePath;
  codeViewerContent.textContent = '// Loading file content...';

  try {
    const res = await fetch(`/api/workspace/file?path=${encodeURIComponent(filePath)}`);
    const data = await res.json();
    if (data.content !== undefined) {
      selectedFile = data;
      codeViewerContent.textContent = data.content;
      codeFileSize.textContent = formatBytes(data.size || data.content.length);
    } else {
      codeViewerContent.textContent = `// Error: ${data.error || 'Could not read file'}`;
    }
  } catch (err) {
    codeViewerContent.textContent = `// Error reading file: ${err.message}`;
  }
}

function handleCopyCode() {
  if (!selectedFile || !selectedFile.content) return;
  navigator.clipboard.writeText(selectedFile.content).then(() => {
    btnCopyCode.textContent = 'Copied!';
    setTimeout(() => { btnCopyCode.textContent = 'Copy'; }, 2000);
  });
}

function getFileIcon(filename) {
  const ext = filename.split('.').pop().toLowerCase();
  switch (ext) {
    case 'ts':
    case 'tsx': return '🔷';
    case 'js':
    case 'jsx': return '📜';
    case 'json': return '📦';
    case 'html': return '🌐';
    case 'css': return '🎨';
    case 'md': return '📝';
    case 'sql': return '🗄️';
    default: return '📄';
  }
}

function formatBytes(bytes) {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// ── Checkpoints & 1-Click Rollback ──────────────────────────────────────────
async function loadCheckpoints() {
  const container = document.getElementById('checkpoints-list');
  try {
    const res = await fetch('/api/checkpoints');
    const data = await res.json();
    const checkpoints = data.checkpoints || [];

    statCheckpointsCount.textContent = checkpoints.length;
    tabCkptBadge.textContent = checkpoints.length;

    if (checkpoints.length === 0) {
      container.innerHTML = '<div class="empty-state">No checkpoints yet. Mutations automatically snapshot workspace.</div>';
      return;
    }

    container.innerHTML = checkpoints.slice().reverse().map(c => `
      <div class="skill-card-item">
        <div class="skill-card-top">
          <span class="skill-name">Ref: ${c.gitRef}</span>
          <button class="btn-pill-sm" onclick="restoreSpecificCheckpoint('${c.id}')">Undo to here</button>
        </div>
        <div class="skill-desc">${escapeHtml(c.description)}</div>
      </div>
    `).join('');
  } catch (err) {
    container.innerHTML = '<div class="empty-state">Failed to load checkpoints.</div>';
  }
}

async function handleQuickUndo() {
  if (!confirm('Revert workspace to the last checkpoint snapshot?')) return;

  try {
    const res = await fetch('/api/checkpoints/undo', { method: 'POST' });
    const data = await res.json();
    if (data.success) {
      alert('Workspace successfully reverted to checkpoint!');
      loadCheckpoints();
      loadWorkspaceFiles();
      reloadSandboxIframe();
    } else {
      alert('Undo failed: ' + (data.error || 'Unknown error'));
    }
  } catch (err) {
    alert('Failed to undo: ' + err.message);
  }
}

window.restoreSpecificCheckpoint = async function(checkpointId) {
  if (!confirm(`Revert workspace to checkpoint ${checkpointId}?`)) return;

  try {
    const res = await fetch('/api/checkpoints/undo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ checkpointId }),
    });
    const data = await res.json();
    if (data.success) {
      alert('Workspace reverted successfully!');
      loadCheckpoints();
      loadWorkspaceFiles();
      reloadSandboxIframe();
    } else {
      alert('Restore failed: ' + data.error);
    }
  } catch (err) {
    alert('Failed to restore checkpoint: ' + err.message);
  }
};

// ── SAF-1 Human Approval Gating ─────────────────────────────────────────────
function showApprovalBanner(evt) {
  activeApprovalId = evt.approvalId || evt.id || evt.toolCallId;
  approvalBanner.classList.remove('hidden');
  approvalRiskBadge.textContent = evt.riskLevel || 'MUTATING ACTION';
  approvalDesc.textContent = evt.description || 'Action requires user permission.';
  approvalToolName.textContent = evt.toolName || 'tool';
  approvalArgsPre.textContent = JSON.stringify(evt.args || {}, null, 2);
}

async function decideApproval(decision) {
  if (!activeApprovalId) return;

  try {
    const res = await fetch(`/api/approvals/${activeApprovalId}/decide`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision }),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || `Server responded with ${res.status}`);
    }
    approvalBanner.classList.add('hidden');
    activeApprovalId = null;
  } catch (err) {
    console.error('Failed to submit approval:', err);
    if (taskStatusHint) {
      taskStatusHint.textContent = `Approval error: ${err.message}`;
    }
  }
}

// ── Feed Rendering Helper ───────────────────────────────────────────────────
function renderEventCard(evt) {
  const card = document.createElement('div');
  card.className = 'event-item';
  const timeStr = new Date(evt.timestamp || Date.now()).toLocaleTimeString();
  const cfg = ROLE_CONFIG[currentRole] || ROLE_CONFIG.orchestrator;

  switch (evt.type) {
    case 'status':
      card.innerHTML = `
        <div class="event-item-meta">
          <span class="role-avatar-pill ${cfg.pillClass}">${cfg.icon} ${cfg.name}</span>
          <span class="phase-pill phase-${evt.phase || 'plan'}">${evt.phase || 'STATUS'}</span>
          <span class="event-stamp">${timeStr}</span>
        </div>
        <div class="event-item-text">${escapeHtml(evt.message)}</div>
      `;
      break;

    case 'message':
      card.innerHTML = `
        <div class="event-item-meta">
          <span class="role-avatar-pill ${cfg.pillClass}">${cfg.icon} ${cfg.name}</span>
          <span class="phase-pill phase-propose">REASONING</span>
          <span class="event-stamp">${timeStr}</span>
        </div>
        <div class="event-item-text">${escapeHtml(evt.content)}</div>
      `;
      break;

    case 'tool_call':
      card.classList.add('event-tool-card');
      const argsJson = JSON.stringify(evt.args, null, 2);
      const outputHtml = evt.result ? `
        <pre class="output-pre">Output:\n${escapeHtml(evt.result.output || evt.result.error || '')}</pre>
      ` : '';

      card.innerHTML = `
        <div class="event-item-meta">
          <span class="role-avatar-pill ${cfg.pillClass}">${cfg.icon} ${cfg.name}</span>
          <span class="phase-pill phase-apply">TOOL: ${escapeHtml(evt.toolName || 'tool')}</span>
          <span class="event-stamp">${timeStr}</span>
        </div>
        <div class="event-item-text">
          <code>${escapeHtml(evt.toolName || 'tool')}</code>
          <pre class="output-pre">${escapeHtml(argsJson)}</pre>
          ${outputHtml}
        </div>
      `;
      loadCheckpoints();
      loadWorkspaceFiles();
      break;

    case 'diff':
      card.innerHTML = `
        <div class="event-item-meta">
          <span class="role-avatar-pill ${cfg.pillClass}">${cfg.icon} ${cfg.name}</span>
          <span class="phase-pill phase-propose">DIFF</span>
          <span class="event-stamp">${timeStr}</span>
        </div>
        <div class="event-item-text">
          <strong>File:</strong> <code>${escapeHtml(evt.filePath)}</code>
          <pre class="output-pre">${escapeHtml(JSON.stringify(evt.hunks, null, 2))}</pre>
        </div>
      `;
      break;

    case 'error':
      card.innerHTML = `
        <div class="event-item-meta">
          <span class="role-avatar-pill qa">🛡️ QA Healer</span>
          <span class="phase-pill" style="background:#fee2e2;color:#b91c1c">ERROR DETECTED</span>
          <span class="event-stamp">${timeStr}</span>
        </div>
        <div class="event-item-text" style="color:#b91c1c">${escapeHtml(evt.message)}</div>
      `;
      break;

    case 'done':
      card.innerHTML = `
        <div class="event-item-meta">
          <span class="role-avatar-pill orchestrator">👑 Lead Orchestrator</span>
          <span class="phase-pill phase-verify">COMPLETED</span>
          <span class="event-stamp">${timeStr}</span>
        </div>
        <div class="event-item-text">
          <strong>Summary:</strong> ${escapeHtml(evt.result?.summary || 'Task completed and verified.')}
        </div>
      `;
      taskStatusHint.textContent = 'App generated and verified. Live sandbox active!';
      btnRunTask.disabled = false;
      btnRunTask.innerHTML = '<span class="btn-sparkle">⚡</span> Build & Launch App';
      loadCheckpoints();
      loadWorkspaceFiles();
      reloadSandboxIframe();
      break;
  }

  eventsFeed.appendChild(card);
  eventsFeed.scrollTop = eventsFeed.scrollHeight;
}

function updateFeedCount() {
  if (feedCount) feedCount.textContent = `${eventCount} events`;
}

// ── Task Dispatcher ─────────────────────────────────────────────────────────
async function handleRunTask() {
  const task = taskInput.value.trim();
  if (!task) {
    taskInput.focus();
    return;
  }

  btnRunTask.disabled = true;
  btnRunTask.innerHTML = '<span>⏳</span> Orchestrating...';
  taskStatusHint.textContent = 'Multi-agent hierarchy decomposing plan and building app...';

  // Make sure Preview tab is active so user sees live development and preview
  const previewTabBtn = document.querySelector('.r-tab-btn[data-tab="tab-preview"]');
  if (previewTabBtn) previewTabBtn.click();

  // Reset DAG milestones to pending
  resetDagDisplay(task);

  try {
    const res = await fetch('/api/runs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ task, mode: 'multi-agent' }),
    });

    if (!res.ok) {
      throw new Error(`Server returned ${res.status}`);
    }
  } catch (err) {
    alert('Failed to start run: ' + err.message);
    btnRunTask.disabled = false;
    btnRunTask.innerHTML = '<span class="btn-sparkle">⚡</span> Build & Launch App';
    taskStatusHint.textContent = 'Ready to build. Multi-agent hierarchy active.';
  }
}

function resetDagDisplay(prompt) {
  dagProgressBadge.textContent = '0 / 5 Complete';
  dagProgressBar.style.width = '0%';
  document.querySelectorAll('.milestone-node').forEach(n => {
    n.className = 'milestone-node pending';
    const pill = n.querySelector('.node-state-pill');
    if (pill) pill.textContent = 'Pending';
  });
}

// ── Utilities ───────────────────────────────────────────────────────────────
function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function capitalize(str) {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1);
}
