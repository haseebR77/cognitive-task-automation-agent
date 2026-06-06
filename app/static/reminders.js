/* reminders.js — Reminder Tool: timed alerts with sound + desktop notifications */
(function () {
  "use strict";

  const STORAGE_KEY = "agent_reminders_queue_v2";
  const SETTINGS_KEY = "agent_reminder_settings_v1";
  const DEFAULTS = {
    enabled: true,
    intervalMinutes: 1,
    sound: true,
    notifications: true,
  };

  const PLAN_HINTS = /plan|assignment|schedule|urgent|deadline|tonight|due/i;
  const REMIND_HINTS = /remind\s+me|reminder|alert\s+me|notify\s+me|set\s+a\s+reminder|ping\s+me/i;

  let timers = new Map();
  const listeners = new Set();

  function loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      return { ...DEFAULTS, ...(raw ? JSON.parse(raw) : {}) };
    } catch {
      return { ...DEFAULTS };
    }
  }

  function saveSettings(patch) {
    const next = { ...loadSettings(), ...patch };
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    listeners.forEach((fn) => { try { fn(next); } catch (e) {} });
    return next;
  }

  function loadQueue() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function saveQueue(queue) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(queue));
  }

  function onSettings(fn) {
    listeners.add(fn);
    try { fn(loadSettings()); } catch (e) {}
    return () => listeners.delete(fn);
  }

  function isReminderRequest(text) {
    return REMIND_HINTS.test(String(text || ""));
  }

  function isPlanningTask(task) {
    if (!task || !task.plan || !task.plan.length) return false;
    const blob = `${task.user_input || ""} ${task.intent || ""}`.toLowerCase();
    if (isReminderRequest(blob) && !/plan|assignment/.test(blob)) return false;
    if (PLAN_HINTS.test(blob)) return true;
    return (task.intent || "").toLowerCase().includes("plan");
  }

  function parseDelayMs(text) {
    const s = String(text || "");
    const sec = s.match(/(\d+)\s*(?:sec(?:ond)?s?)/i);
    if (sec) return Math.max(1000, parseInt(sec[1], 10) * 1000);
    const min = s.match(/(\d+)\s*(?:min(?:ute)?s?)/i);
    if (min) return parseInt(min[1], 10) * 60000;
    if (/half\s+(?:an?\s+)?hour/i.test(s)) return 30 * 60000;
    const hr = s.match(/(\d+)\s*hours?/i);
    if (hr) return parseInt(hr[1], 10) * 3600000;
    return loadSettings().intervalMinutes * 60000;
  }

  function parseMessage(text) {
    const s = String(text || "");
    const patterns = [
      /remind\s+me\s+(?:after|in)\s+.+?\s+(?:to|for)\s+(.+)/i,
      /remind\s+me\s+(?:to|for)\s+(.+?)(?:\s+(?:in|after)\s+\d+|$)/i,
      /(?:alert|notify)\s+me\s+(?:to|for)\s+(.+)/i,
      /remind\s+me\s+(?:about\s+)?(.+)/i,
      /set\s+a\s+reminder\s+(?:to|for)\s+(.+)/i,
    ];
    for (const pat of patterns) {
      const m = s.match(pat);
      if (m) {
        let msg = m[1].replace(/\s+(?:in|after)\s+\d+.*$/i, "").trim(" .?!,;");
        if (msg) return msg.slice(0, 200);
      }
    }
    return "Your reminder";
  }

  function parsePayloadFromText(text) {
    const s = String(text || "");
    return {
      type: "reminder",
      message: parseMessage(s),
      delay_ms: parseDelayMs(s),
      delay_minutes: parseDelayMs(s) / 60000,
    };
  }

  function extractPayloadsFromTask(task) {
    const found = [];
    for (const step of task.steps || []) {
      if (step.tool !== "reminder" || !step.output) continue;
      const m = step.output.match(/REMINDER_PAYLOAD:(\{.+?\})/);
      if (m) {
        try {
          const p = JSON.parse(m[1]);
          found.push(p);
        } catch (e) { /* ignore */ }
      }
    }
    if (!found.length && isReminderRequest(task.user_input)) {
      found.push(parsePayloadFromText(task.user_input));
    }
    return found;
  }

  function playAlertSound() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const beep = (t0, freq, vol) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.exponentialRampToValueAtTime(vol || 0.32, t0 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.42);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.45);
      };
      const now = ctx.currentTime;
      beep(now, 880, 0.32);
      beep(now + 0.5, 1046, 0.32);
      beep(now + 1.05, 880, 0.28);
      setTimeout(() => { try { ctx.close(); } catch (e) {} }, 1800);
    } catch (e) { /* ignore */ }
  }

  function showDesktopNotification(title, body) {
    const s = loadSettings();
    if (!s.notifications || !("Notification" in window)) return;
    if (Notification.permission !== "granted") return;
    try {
      const n = new Notification(title, {
        body,
        tag: "agent-reminder-" + Date.now(),
        requireInteraction: true,
      });
      n.onclick = () => { window.focus(); n.close(); };
    } catch (e) { /* ignore */ }
  }

  function dispatchToast(payload) {
    window.dispatchEvent(new CustomEvent("plan-reminder", { detail: payload }));
  }

  function fireItem(item) {
    const s = loadSettings();
    const title = item.kind === "plan_step"
      ? `Plan reminder — Step ${item.stepIndex + 1}`
      : "⏰ Reminder";
    const body = item.message || item.stepText || "Time's up!";
    if (s.sound) playAlertSound();
    showDesktopNotification(title, body);
    dispatchToast({
      id: item.id,
      kind: item.kind === "plan_step" ? "alert" : "reminder",
      taskId: item.taskId,
      stepIndex: item.stepIndex,
      totalSteps: item.totalSteps,
      title,
      body,
      message: body,
      firedAt: Date.now(),
    });
  }

  function clearTimer(id) {
    const t = timers.get(id);
    if (t) clearTimeout(t);
    timers.delete(id);
  }

  function scheduleOne(item) {
    clearTimer(item.id);
    const delay = Math.max(item.fireAt - Date.now(), 500);
    const timer = setTimeout(() => {
      fireItem(item);
      saveQueue(loadQueue().filter((x) => x.id !== item.id));
      clearTimer(item.id);
    }, delay);
    timers.set(item.id, timer);
  }

  function cancelAll() {
    timers.forEach((t) => clearTimeout(t));
    timers.clear();
    saveQueue([]);
  }

  function getPending() {
    const now = Date.now();
    return loadQueue().filter((x) => x.fireAt > now).sort((a, b) => a.fireAt - b.fireAt);
  }

  function restorePending() {
    const now = Date.now();
    const q = loadQueue().filter((x) => x.fireAt > now);
    saveQueue(q);
    q.forEach(scheduleOne);
  }

  function buildPlanStepQueue(task, intervalMs) {
    const steps = (task.plan || []).filter(Boolean);
    const base = Date.now();
    return steps.map((stepText, i) => ({
      id: `plan-${task.task_id}-${i}-${base}`,
      kind: "plan_step",
      taskId: task.task_id,
      stepIndex: i,
      stepText,
      message: stepText,
      totalSteps: steps.length,
      fireAt: base + intervalMs * (i + 1),
    }));
  }

  function buildReminderQueue(task, payloads) {
    const base = Date.now();
    return payloads.map((p, i) => ({
      id: `rem-${task.task_id}-${i}-${base}`,
      kind: "reminder",
      taskId: task.task_id,
      message: p.message || "Reminder",
      fireAt: p.fire_at ? new Date(p.fire_at).getTime() : base + (p.delay_ms || p.delay_minutes * 60000 || 60000),
    }));
  }

  async function ensurePermission() {
    const s = loadSettings();
    if (s.notifications && "Notification" in window && Notification.permission === "default") {
      try { await Notification.requestPermission(); } catch (e) { /* ignore */ }
    }
  }

  async function processTaskResult(task) {
    const s = loadSettings();
    if (!s.enabled || !task || task.status === "escalated") return [];

    await ensurePermission();

    const payloads = extractPayloadsFromTask(task);
    const hasExplicitReminder = payloads.length > 0 || isReminderRequest(task.user_input);
    const hasPlanReminders = isPlanningTask(task) && (task.plan || []).length > 0;

    if (!hasExplicitReminder && !hasPlanReminders) return [];

    cancelAll();

    let queue = [];

    if (hasExplicitReminder) {
      queue = queue.concat(buildReminderQueue(task, payloads));
    }

    if (hasPlanReminders) {
      const intervalMs = parseDelayMs(task.user_input) || s.intervalMinutes * 60000;
      queue = queue.concat(buildPlanStepQueue(task, intervalMs));
    }

    if (!queue.length) return [];

    saveQueue(queue);
    queue.forEach(scheduleOne);

    const first = queue[0];
    dispatchToast({
      kind: "scheduled",
      taskId: task.task_id,
      count: queue.length,
      reminderCount: queue.filter((x) => x.kind === "reminder").length,
      planCount: queue.filter((x) => x.kind === "plan_step").length,
      intervalMinutes: Math.round((first.fireAt - Date.now()) / 60000) || 1,
      firstAt: new Date(first.fireAt).toLocaleTimeString(),
      message: first.message || first.stepText,
    });

    return queue;
  }

  async function requestPermission() {
    if (!("Notification" in window)) return "unsupported";
    if (Notification.permission === "granted") return "granted";
    if (Notification.permission === "denied") return "denied";
    return await Notification.requestPermission();
  }

  function testAlert() {
    playAlertSound();
    showDesktopNotification("Reminder test", "Drinking water — this is how your alerts will look and sound.");
    dispatchToast({
      kind: "test",
      title: "Reminder test",
      body: "Sound and notification are working.",
      firedAt: Date.now(),
    });
  }

  restorePending();

  window.PlanReminders = {
    loadSettings,
    saveSettings,
    onSettings,
    isPlanningTask,
    isReminderRequest,
    processTaskResult,
    maybeSchedule: processTaskResult,
    cancelAll,
    getPending,
    requestPermission,
    testAlert,
    playAlertSound,
  };
})();
