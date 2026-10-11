/**
 * Forge Live Dashboard — Client Application Logic.
 */

// State
let activeApprovalId = null;
let eventSource = null;

// Elements
const taskInput = document.getElementById('task-input');
const btnRunTask = document.getElementById('btn-run-task');
const eventsFeed = document.getElementById('events-feed');
const btnClearFeed = document.getElementById('btn-clear-feed');
const workspaceDisplay = document.getElementById('workspace-path-display');
const statSkillsCount = document.getElementById('stat-skills-count');
const statToolsCount = document.getElementById('stat-tools-count');
const statCheckpointsCount = document.getElementById('stat-checkpoints-count');
const tabSkillsBadge = document.getElementById('tab-skills-badge');
const tabToolsBadge = document.getElementById('tab-tools-badge');
const tabCkptBadge = document.getElementById('tab-ckpt-badge');
const taskStatusHint = document.getElementById('task-status-hint');

// Approval Banner Elements
const approvalBanner = document.getElementById('approval-banner');
const approvalRiskBadge = document.getElementById('approval-risk-badge');
const approvalDesc = document.getElementById('approval-desc');
const approvalToolName = document.getElementById('approval-tool-name');
const approvalArgsPre = document.getElementById('approval-args-pre');
const btnApprove = document.getElementById('btn-approve');
const btnApproveAll = document.getElementById('btn-approve-all');
const btnReject = document.getElementById('btn-reject');
const btnQuickUndo = document.getElementById('btn-quick-undo');

// Initialize
document.addEventListener('DOMContentLoaded', () => {
  setupTabs();
  setupQuickChips();
  setupEventListeners();
  loadInitialData();
  connectEventStream();
});

// Setup Tabs
function setupTabs() {
  const tabButtons = document.querySelectorAll('.tab-btn');
  tabButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      tabButtons.forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));

      btn.classList.add('active');
      const targetId = btn.getAttribute('data-tab');
      const targetPane = document.getElementById(targetId);
      if (targetPane) targetPane.classList.add('active');
    });
  });
}

// Setup Quick Action Chips
function setupQuickChips() {
  document.querySelectorAll('.chip-btn').forEach(chip => {
    chip.addEventListener('click', () => {
      taskInput.value = chip.getAttribute('data-task');
      taskInput.focus();
    });
  });
}

// Setup Listeners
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
  });

  btnApprove.addEventListener('click', () => decideApproval('approved'));
  btnApproveAll.addEventListener('click', () => decideApproval('approved_all'));
  btnReject.addEventListener('click', () => decideApproval('rejected'));

  btnQuickUndo.addEventListener('click', handleQuickUndo);
}

// Load Initial Metadata
async function loadInitialData() {
  try {
    // 1. Status
    const statusRes = await fetch('/api/status');
    const statusData = await statusRes.json();
    workspaceDisplay.textContent = statusData.workspace || 'c:\\Users\\Saurabh Kumar\\Documents\\Projects\\Omega';
    statSkillsCount.textContent = statusData.activeSkillsCount || 18;
    tabSkillsBadge.textContent = statusData.activeSkillsCount || 18;
    statToolsCount.textContent = statusData.activeToolsCount || 10;
    tabToolsBadge.textContent = statusData.activeToolsCount || 10;

    // 2. Skills
    loadSkills();

    // 3. Tools
    loadTools();

    // 4. Checkpoints
    loadCheckpoints();
  } catch (err) {
    console.error('Failed to load initial data:', err);
  }
}

// Load Skills List
async function loadSkills() {
  const container = document.getElementById('skills-list');
  try {
    const res = await fetch('/api/skills');
    const data = await res.json();
    const skills = data.skills || [];

    if (skills.length === 0) {
      container.innerHTML = '<div class="empty-state">No skills found.</div>';
      return;
    }

    container.innerHTML = skills.map(s => `
      <div class="meta-card">
        <div class="meta-card-title">
          <span>/${s.name}</span>
          <span class="meta-card-badge">Skill</span>
        </div>
        <div class="meta-card-desc">${escapeHtml(s.description)}</div>
      </div>
    `).join('');
  } catch (err) {
    container.innerHTML = '<div class="empty-state">Failed to load skills list.</div>';
  }
}

// Load Tools List
async function loadTools() {
  const container = document.getElementById('tools-list');
  try {
    const res = await fetch('/api/tools');
    const data = await res.json();
    const tools = data.tools || [];

    container.innerHTML = tools.map(t => `
      <div class="meta-card">
        <div class="meta-card-title">
          <span>${t.name}</span>
          <span class="meta-card-badge">${t.permission}</span>
        </div>
        <div class="meta-card-desc">${escapeHtml(t.description)}</div>
      </div>
    `).join('');
  } catch (err) {
    container.innerHTML = '<div class="empty-state">Failed to load tools.</div>';
  }
}

// Load Checkpoints
async function loadCheckpoints() {
  const container = document.getElementById('checkpoints-list');
  try {
    const res = await fetch('/api/checkpoints');
    const data = await res.json();
    const checkpoints = data.checkpoints || [];

    statCheckpointsCount.textContent = checkpoints.length;
    tabCkptBadge.textContent = checkpoints.length;

    if (checkpoints.length === 0) {
      container.innerHTML = '<div class="empty-state">No checkpoints taken yet. Mutating writes will automatically snapshot workspace.</div>';
      return;
    }

    container.innerHTML = checkpoints.map(c => `
      <div class="meta-card">
        <div class="meta-card-title">
          <span>Ref: ${c.gitRef}</span>
          <button class="btn-secondary" onclick="restoreSpecificCheckpoint('${c.id}')">Undo to here</button>
        </div>
        <div class="meta-card-desc">${escapeHtml(c.description)}</div>
      </div>
    `).join('');
  } catch (err) {
    container.innerHTML = '<div class="empty-state">Failed to load checkpoints.</div>';
  }
}

// Real-Time Event Stream (SSE)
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
    // Reconnect after brief pause
    setTimeout(connectEventStream, 3000);
  };
}

// Render Server Events
function handleServerEvent(evt) {
  const card = document.createElement('div');
  card.className = 'event-card';

  const timeStr = new Date(evt.timestamp || Date.now()).toLocaleTimeString();

  switch (evt.type) {
    case 'status':
      card.classList.add('event-status');
      card.innerHTML = `
        <div class="event-header">
          <span class="phase-badge phase-${evt.phase || 'plan'}">${evt.phase || 'STATUS'}</span>
          <span class="event-time">${timeStr}</span>
        </div>
        <div class="event-body">${escapeHtml(evt.message)}</div>
      `;
      break;

    case 'message':
      card.innerHTML = `
        <div class="event-header">
          <span class="phase-badge phase-propose">AGENT RESPONSE</span>
          <span class="event-time">${timeStr}</span>
        </div>
        <div class="event-body">${escapeHtml(evt.content)}</div>
      `;
      break;

    case 'tool_call':
      card.classList.add('event-tool');
      const argsJson = JSON.stringify(evt.args, null, 2);
      const outputHtml = evt.result ? `
        <div class="tool-output-block">Output:\n${escapeHtml(evt.result.output || evt.result.error || '')}</div>
      ` : '';

      card.innerHTML = `
        <div class="event-header">
          <span class="phase-badge phase-apply">TOOL EXECUTION: ${evt.toolName}</span>
          <span class="event-time">${timeStr}</span>
        </div>
        <div class="event-body">
          <code>${evt.toolName}</code> with parameters:
          <pre class="tool-output-block">${escapeHtml(argsJson)}</pre>
          ${outputHtml}
        </div>
      `;
      loadCheckpoints();
      break;

    case 'approval_request':
      showApprovalBanner(evt);
      card.innerHTML = `
        <div class="event-header">
          <span class="phase-badge phase-apply" style="color:#f59e0b">APPROVAL REQUIRED</span>
          <span class="event-time">${timeStr}</span>
        </div>
        <div class="event-body">
          Gated action: <strong>${escapeHtml(evt.description)}</strong>
        </div>
      `;
      break;

    case 'diff':
      card.innerHTML = `
        <div class="event-header">
          <span class="phase-badge phase-propose">CODE DIFF</span>
          <span class="event-time">${timeStr}</span>
        </div>
        <div class="event-body">
          <strong>File:</strong> <code>${escapeHtml(evt.filePath)}</code>
          <div class="tool-output-block">${escapeHtml(JSON.stringify(evt.hunks, null, 2))}</div>
        </div>
      `;
      break;

    case 'error':
      card.innerHTML = `
        <div class="event-header">
          <span class="phase-badge" style="background:rgba(244,63,94,0.2);color:#f43f5e">ERROR</span>
          <span class="event-time">${timeStr}</span>
        </div>
        <div class="event-body" style="color:#f43f5e">${escapeHtml(evt.message)}</div>
      `;
      break;

    case 'done':
      card.innerHTML = `
        <div class="event-header">
          <span class="phase-badge phase-verify">COMPLETED</span>
          <span class="event-time">${timeStr}</span>
        </div>
        <div class="event-body">
          <strong>Summary:</strong> ${escapeHtml(evt.result.summary || 'Task completed successfully.')}
        </div>
      `;
      taskStatusHint.textContent = 'Task completed.';
      btnRunTask.disabled = false;
      btnRunTask.innerHTML = '<span class="btn-icon">⚡</span> Run Task';
      loadCheckpoints();
      break;
  }

  eventsFeed.appendChild(card);
  eventsFeed.scrollTop = eventsFeed.scrollHeight;
}

// Show Approval Banner
function showApprovalBanner(evt) {
  activeApprovalId = evt.approvalId || evt.id || evt.toolCallId;
  approvalBanner.classList.remove('hidden');
  approvalRiskBadge.textContent = evt.riskLevel || 'MUTATING ACTION';
  approvalDesc.textContent = evt.description || 'Action requires user permission.';
  approvalToolName.textContent = evt.toolName || 'tool';
  approvalArgsPre.textContent = JSON.stringify(evt.args || {}, null, 2);
}

// Decide Approval
async function decideApproval(decision) {
  if (!activeApprovalId) return;

  try {
    await fetch(`/api/approvals/${activeApprovalId}/decide`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision }),
    });
    approvalBanner.classList.add('hidden');
    activeApprovalId = null;
  } catch (err) {
    alert('Failed to submit approval: ' + err.message);
  }
}

// Handle Task Dispatch
async function handleRunTask() {
  const task = taskInput.value.trim();
  if (!task) {
    taskInput.focus();
    return;
  }

  btnRunTask.disabled = true;
  btnRunTask.innerHTML = '<span class="btn-icon">⏳</span> Dispatching...';
  taskStatusHint.textContent = 'Agent executing task...';

  try {
    const res = await fetch('/api/runs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ task }),
    });

    if (!res.ok) {
      throw new Error(`Server returned ${res.status}`);
    }
  } catch (err) {
    alert('Failed to start run: ' + err.message);
    btnRunTask.disabled = false;
    btnRunTask.innerHTML = '<span class="btn-icon">⚡</span> Run Task';
    taskStatusHint.textContent = 'Ready to execute tasks.';
  }
}

// Quick Undo
async function handleQuickUndo() {
  if (!confirm('Revert workspace to the last checkpoint snapshot?')) return;

  try {
    const res = await fetch('/api/checkpoints/undo', { method: 'POST' });
    const data = await res.json();
    if (data.success) {
      alert('Workspace successfully reverted to checkpoint!');
      loadCheckpoints();
    } else {
      alert('Undo failed: ' + (data.error || 'Unknown error'));
    }
  } catch (err) {
    alert('Failed to undo: ' + err.message);
  }
}

// Restore Specific Checkpoint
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
    } else {
      alert('Restore failed: ' + data.error);
    }
  } catch (err) {
    alert('Failed to restore checkpoint: ' + err.message);
  }
};

// HTML Escaping Helper
function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
