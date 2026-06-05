const form = document.getElementById("agentForm");
const taskInput = document.getElementById("taskInput");
const fileInput = document.getElementById("fileInput");
const uploadZone = document.getElementById("uploadZone");
const filePreview = document.getElementById("filePreview");
const browseBtn = document.getElementById("browseBtn");
const removeFileBtn = document.getElementById("removeFileBtn");
const runBtn = document.getElementById("runBtn");
const btnLoader = document.getElementById("btnLoader");
const emptyState = document.getElementById("emptyState");
const resultsContent = document.getElementById("resultsContent");
const statusBadge = document.getElementById("statusBadge");
const resultMeta = document.getElementById("resultMeta");
const intentText = document.getElementById("intentText");
const planList = document.getElementById("planList");
const stepsContainer = document.getElementById("stepsContainer");
const toolsUsed = document.getElementById("toolsUsed");
const finalAnswer = document.getElementById("finalAnswer");
const historyList = document.getElementById("historyList");
const refreshHistory = document.getElementById("refreshHistory");
const openArchiveBtn = document.getElementById("openArchiveBtn");
const closeArchiveBtn = document.getElementById("closeArchiveBtn");
const archiveDrawer = document.getElementById("archiveDrawer");
const archiveBackdrop = document.getElementById("archiveBackdrop");
const archiveCount = document.getElementById("archiveCount");
const llmMode = document.getElementById("llmMode");

document.querySelectorAll(".chip").forEach((chip) => {
  chip.addEventListener("click", () => {
    taskInput.value = chip.dataset.example;
    taskInput.focus();
  });
});

uploadZone.addEventListener("click", (event) => {
  if (event.target.closest(".btn-browse")) return;
  fileInput.click();
});

browseBtn.addEventListener("click", (event) => {
  event.preventDefault();
  event.stopPropagation();
  fileInput.click();
});

removeFileBtn.addEventListener("click", (event) => {
  event.preventDefault();
  event.stopPropagation();
  clearFileSelection();
});

uploadZone.addEventListener("dragover", (event) => {
  event.preventDefault();
  uploadZone.classList.add("dragover");
});

uploadZone.addEventListener("dragleave", () => {
  uploadZone.classList.remove("dragover");
});

uploadZone.addEventListener("drop", (event) => {
  event.preventDefault();
  uploadZone.classList.remove("dragover");
  if (event.dataTransfer.files.length) {
    fileInput.files = event.dataTransfer.files;
    updateFileDisplay();
  }
});

fileInput.addEventListener("change", updateFileDisplay);

function updateFileDisplay() {
  const fileNameEl = document.getElementById("fileSelected");
  if (fileInput.files.length > 0) {
    const name = fileInput.files[0].name;
    fileNameEl.textContent = name;
    filePreview.classList.remove("hidden");
    uploadZone.classList.add("has-file");
  } else {
    clearFileSelection();
  }
}

function clearFileSelection() {
  fileInput.value = "";
  document.getElementById("fileSelected").textContent = "";
  filePreview.classList.add("hidden");
  uploadZone.classList.remove("has-file");
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  await runAgent();
});

refreshHistory.addEventListener("click", loadHistory);

openArchiveBtn.addEventListener("click", openArchive);
closeArchiveBtn.addEventListener("click", closeArchive);
archiveBackdrop.addEventListener("click", closeArchive);

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeArchive();
});

function openArchive() {
  archiveDrawer.classList.remove("hidden");
  archiveBackdrop.classList.remove("hidden");
  requestAnimationFrame(() => {
    archiveDrawer.classList.add("open");
    archiveBackdrop.classList.add("visible");
  });
  archiveDrawer.setAttribute("aria-hidden", "false");
  loadHistory();
}

function closeArchive() {
  archiveDrawer.classList.remove("open");
  archiveBackdrop.classList.remove("visible");
  archiveDrawer.setAttribute("aria-hidden", "true");
  setTimeout(() => {
    archiveDrawer.classList.add("hidden");
    archiveBackdrop.classList.add("hidden");
  }, 260);
}

async function runAgent() {
  const text = taskInput.value.trim();
  const hasFile = fileInput.files.length > 0;

  if (!text && !hasFile) {
    alert("Please enter a task description or upload a file.");
    taskInput.focus();
    return;
  }

  const taskText = text || "Summarize this uploaded document and find key points";

  setLoading(true);
  resultsContent.classList.add("hidden");

  const formData = new FormData();
  formData.append("user_input", taskText);

  if (fileInput.files.length > 0) {
    formData.append("file", fileInput.files[0]);
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 90000);

  try {
    const response = await fetch("/api/run-agent", {
      method: "POST",
      body: formData,
      signal: controller.signal,
    });

    let data;
    try {
      data = await response.json();
    } catch {
      throw new Error("Server returned an invalid response. Restart the app and try again.");
    }

    if (!response.ok) {
      const detail = typeof data.detail === "string"
        ? data.detail
        : Array.isArray(data.detail)
          ? data.detail.map((item) => item.msg || item).join(", ")
          : "Failed to run agent.";
      throw new Error(detail);
    }

    renderResults(data);
    await loadHistory(data.task_id);
  } catch (error) {
    if (error.name === "AbortError") {
      alert("Request timed out. The server may be busy or restarting. Please try again.");
    } else {
      alert(error.message || "Something went wrong.");
    }
  } finally {
    clearTimeout(timeoutId);
    setLoading(false);
  }
}

function setLoading(loading) {
  runBtn.disabled = loading;
  btnLoader.classList.toggle("hidden", !loading);
  runBtn.querySelector(".btn-text").textContent = loading ? "Processing..." : "Execute Agent";
}

function setModeLabel(text) {
  const modeText = llmMode.querySelector(".mode-text");
  if (modeText) modeText.textContent = text;
}

function renderResults(data) {
  emptyState.classList.add("hidden");
  resultsContent.classList.remove("hidden");

  statusBadge.classList.remove("hidden");
  statusBadge.textContent = data.status;
  statusBadge.className = `status-badge status-${data.status}`;

  if (data.task_id) {
    resultMeta.textContent = `Task #${data.task_id} · ${formatStatus(data.status)}`;
  } else {
    resultMeta.textContent = formatStatus(data.status);
  }

  if (data.llm_mode) {
    setModeLabel(data.llm_mode === "openai" ? "OpenAI Gateway active" : "Standalone planning mode");
  }

  intentText.textContent = data.intent || "—";

  planList.innerHTML = "";
  (data.plan || []).forEach((step) => {
    const li = document.createElement("li");
    li.textContent = step;
    planList.appendChild(li);
  });

  stepsContainer.innerHTML = "";
  (data.steps || []).forEach((step) => {
    const card = document.createElement("div");
    const toolClass = step.tool ? `tool-${step.tool}` : "none";
    card.className = `step-card ${toolClass}`;

    const toolLabel = step.tool ? step.tool.replace("_", " ") : "reasoning";
    card.innerHTML = `
      <div class="step-header">
        <span class="step-number">Step ${step.step_number}</span>
        <span class="tool-tag ${toolClass}">${escapeHtml(toolLabel)}</span>
      </div>
      <p class="step-desc">${escapeHtml(step.description)}</p>
      <div class="step-output-label">Output</div>
      <div class="step-output">${escapeHtml(step.output || "—")}</div>
    `;
    stepsContainer.appendChild(card);
  });

  toolsUsed.innerHTML = "";
  if (data.tools_used && data.tools_used.length > 0) {
    data.tools_used.forEach((tool) => {
      const pill = document.createElement("span");
      pill.className = `tool-pill tool-${tool}`;
      pill.textContent = tool.replace("_", " ");
      toolsUsed.appendChild(pill);
    });
  } else {
    toolsUsed.innerHTML = '<span class="no-tools">No external tools used</span>';
  }

  finalAnswer.textContent = data.final_answer || "No answer generated.";
}

function formatStatus(status) {
  if (!status) return "Completed";
  return status.charAt(0).toUpperCase() + status.slice(1);
}

async function loadHistory(activeId = null) {
  try {
    const response = await fetch("/api/tasks");
    const data = await response.json();
    renderHistory(data.tasks || [], activeId);
  } catch {
    historyList.innerHTML = '<p class="muted">Could not load task history.</p>';
  }
}

function renderHistory(tasks, activeId = null) {
  archiveCount.textContent = tasks.length;
  archiveCount.classList.toggle("hidden", tasks.length === 0);

  if (!tasks.length) {
    historyList.innerHTML = '<p class="muted">No tasks yet. Run your first task above.</p>';
    return;
  }

  historyList.innerHTML = "";
  tasks.forEach((task) => {
    const item = document.createElement("div");
    item.className = "history-item";
    item.dataset.taskId = task.id;
    if (activeId && task.id === activeId) {
      item.classList.add("active");
    }

    const date = task.created_at ? new Date(task.created_at).toLocaleString() : "—";

    item.innerHTML = `
      <div class="history-item-top">
        <span class="history-id">Task #${task.id}</span>
        <span class="history-status status-${task.status}">${task.status}</span>
      </div>
      <p class="history-input">${escapeHtml(task.user_input)}</p>
      <div class="history-meta">${date}</div>
    `;

    item.addEventListener("click", () => {
      loadTaskDetail(task.id);
      closeArchive();
    });
    historyList.appendChild(item);
  });
}

async function loadTaskDetail(taskId) {
  try {
    const response = await fetch(`/api/tasks/${taskId}`);
    const data = await response.json();

    if (!response.ok) {
      throw new Error("Task not found.");
    }

    renderResults({
      task_id: data.id,
      user_input: data.user_input,
      intent: inferIntent(data),
      plan: data.plan,
      steps: buildStepsFromLogs(data),
      tools_used: [...new Set((data.tool_logs || []).map((l) => l.tool_name))],
      final_answer: data.final_answer,
      status: data.status,
      llm_mode: null,
    });

    document.querySelectorAll(".history-item").forEach((el) => el.classList.remove("active"));
    const active = historyList.querySelector(`[data-task-id="${taskId}"]`);
    if (active) active.classList.add("active");
  } catch (error) {
    alert(error.message || "Failed to load task.");
  }
}

function buildStepsFromLogs(task) {
  const plan = task.plan || [];
  const logs = task.tool_logs || [];
  let logIndex = 0;

  return plan.map((desc, idx) => {
    const log = logs[logIndex];
    const usesTool = log && logIndex < logs.length;

    const step = {
      step_number: idx + 1,
      description: desc,
      tool: usesTool ? log.tool_name : null,
      output: usesTool ? log.tool_output : "Reasoning step (from history).",
    };

    if (usesTool) logIndex += 1;
    return step;
  });
}

function inferIntent(task) {
  const input = (task.user_input || "").toLowerCase();
  if (input.includes("calculate") || input.includes("%")) return "Mathematical calculation";
  if (input.includes("search")) return "Web research and summarization";
  if (input.includes("summarize") || input.includes("document")) return "Document analysis";
  if (input.includes("plan")) return "Structured planning";
  return "Task automation";
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text ?? "";
  return div.innerHTML;
}

loadHistory();
setModeLabel("Standalone mode · no API key required");

fetch("/api/tasks")
  .then((r) => r.json())
  .then((data) => {
    if (data.tasks && data.tasks.length) {
      setModeLabel("Cognitive Task Automation Agent ready");
    }
  })
  .catch(() => {
    setModeLabel("Fallback mode · offline ready");
  });
