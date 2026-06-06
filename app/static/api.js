/* api.js — backend API layer for the Cognitive Task Automation Agent.
   Exposes window.AgentAPI. Talks to the FastAPI backend over REST; if the
   backend is unreachable or returns a non-JSON / error response, it falls back
   to the in-browser simulation (AgentEngine + AgentData) so the UI keeps working.

   Expected backend contract (see app/api_routes.py):
     POST  {base}/api/run        body: JSON { "task": str }  OR  multipart { task, file }
            -> 200 JSON task object
     GET   {base}/api/tasks       -> 200 JSON array of task objects (or { tasks: [...] })
     GET   {base}/api/tasks/{id}  -> 200 JSON task object
     GET   {base}/api/stats       -> 200 JSON { total, completed, escalated, ... }  (optional)

   Task object fields (snake_case from backend is auto-normalized):
     task_id|id, user_input|task, intent, plan[], steps[{step_number,description,tool,output}],
     tools_used[]|tools[], final_answer|answer, status, escalation_reason, created_at
*/
(function () {
  "use strict";

  // Configure via <script>window.AGENT_API_BASE="https://api.example.com"</script> before this file.
  const BASE = (typeof window.AGENT_API_BASE === "string" ? window.AGENT_API_BASE : "").replace(/\/$/, "");
  const ENDPOINTS = {
    run: "/api/run",
    tasks: "/api/tasks",
    task: (id) => `/api/tasks/${id}`,
    stats: "/api/stats",
  };

  let mode = "offline"; // 'live' | 'offline'
  let offlineKnown = false; // set once a same-origin probe fails, so we stop waiting on dead fetches
  const listeners = new Set();
  function setMode(m) { if (m !== mode) { mode = m; listeners.forEach((fn) => { try { fn(m); } catch (e) {} }); } }
  function onMode(fn) { listeners.add(fn); try { fn(mode); } catch (e) {} return () => listeners.delete(fn); }

  async function apiFetch(path, opts, timeoutMs) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs || 9000);
    try {
      const res = await fetch(BASE + path, {
        ...opts,
        signal: ctrl.signal,
        headers: { Accept: "application/json", ...(opts && opts.headers) },
      });
      clearTimeout(timer);
      if (!res.ok) throw new Error("HTTP " + res.status);
      const ct = res.headers.get("content-type") || "";
      if (!ct.includes("json")) throw new Error("non-json response");
      return await res.json();
    } catch (e) {
      clearTimeout(timer);
      throw e;
    }
  }

  // Normalize a backend task (snake_case / varied keys) into the UI's shape.
  function normalize(raw) {
    if (!raw || typeof raw !== "object") throw new Error("bad task payload");
    const pick = (...keys) => { for (const k of keys) if (raw[k] !== undefined && raw[k] !== null) return raw[k]; return undefined; };
    const rawSteps = pick("steps") || [];
    const status = (pick("status") || "completed").toLowerCase();
    const created = pick("created_at", "createdAt", "timestamp");
    return {
      task_id: pick("task_id", "id") ?? window.AgentData.nextId(),
      user_input: pick("user_input", "task", "input", "prompt") || "",
      intent: pick("intent") || "",
      plan: pick("plan", "steps_plan") || [],
      steps: rawSteps.map((s, i) => ({
        step_number: s.step_number ?? s.number ?? i + 1,
        description: s.description ?? s.desc ?? s.step ?? "",
        tool: s.tool && String(s.tool).toLowerCase() !== "none" ? String(s.tool).toLowerCase() : null,
        output: s.output ?? s.result ?? s.tool_output ?? "",
      })),
      tools_used: (pick("tools_used", "tools") || []).map((x) => String(x).toLowerCase()),
      final_answer: pick("final_answer", "answer", "response", "result") || "",
      status: status === "success" ? "completed" : status,
      escalateReason: pick("escalation_reason", "escalateReason", "reason") || null,
      createdAt: created ? new Date(created) : new Date(),
      durationMs: pick("duration_ms", "durationMs") || 1500,
    };
  }

  async function runTask(input, fileContent, fileName) {
    // Fast path: if a prior same-origin probe already failed, skip the dead fetch.
    if (!BASE && offlineKnown) { setMode("offline"); return window.buildRun(input, fileContent || null); }
    try {
      let data;
      if (fileContent) {
        const fd = new FormData();
        fd.append("task", input);
        fd.append("file", new Blob([fileContent], { type: "text/plain" }), fileName || "document.txt");
        data = await apiFetch(ENDPOINTS.run, { method: "POST", body: fd });
      } else {
        data = await apiFetch(ENDPOINTS.run, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ task: input }),
        });
      }
      offlineKnown = false;
      setMode("live");
      return normalize(data);
    } catch (e) {
      if (!BASE) offlineKnown = true;
      setMode("offline");
      return window.buildRun(input, fileContent || null);
    }
  }

  async function listTasks() {
    try {
      const data = await apiFetch(ENDPOINTS.tasks, { method: "GET" });
      const arr = Array.isArray(data) ? data : (data.tasks || []);
      const tasks = arr.map(normalize).sort((a, b) => b.createdAt - a.createdAt);
      offlineKnown = false;
      setMode("live");
      return tasks;
    } catch (e) {
      if (!BASE) offlineKnown = true;
      setMode("offline");
      return window.AgentData.tasks.slice();
    }
  }

  async function getTask(id) {
    try {
      const data = await apiFetch(ENDPOINTS.task(id), { method: "GET" });
      setMode("live");
      return normalize(data);
    } catch (e) {
      return window.AgentData.tasks.find((t) => String(t.task_id) === String(id)) || null;
    }
  }

  window.AgentAPI = {
    runTask, listTasks, getTask, onMode, ENDPOINTS,
    get mode() { return mode; },
    get base() { return BASE; },
  };
})();
