/* data.js — seeded task corpus + computed analytics. Exposes window.AgentData.
   Tasks are built through the real AgentEngine so plans/tools/answers are authentic. */
(function () {
  "use strict";
  const E = window.AgentEngine;

  const SAMPLE_DOC = "Artificial intelligence agents are transforming how organizations approach routine work. By combining language understanding with tool use, these systems can plan multi-step tasks and execute them with minimal supervision. Early adopters report significant time savings on research, calculation, and document analysis. However, responsible deployment requires clear guardrails, including escalation paths for ambiguous or unsafe requests. The most effective agents remain transparent, showing their plan and the tools they used at each step.";

  // No seed/test data — tasks come from real runs (persisted by the backend).
  const SEED = [];

  let SEQ = 1012;
  const now = Date.now();

  function build(prompt, hoursAgo, hasFile) {
    const fileContent = hasFile ? SAMPLE_DOC : null;
    const plan = E.createPlan(prompt, hasFile);
    const steps = [];
    const toolsUsed = [];
    const toolOutputs = [];
    if (!plan.escalate) {
      plan.steps.forEach((desc, i) => {
        const tool = (plan.tools[i] || "none").toLowerCase();
        if (tool === "none") {
          steps.push({ step_number: i + 1, description: desc, tool: null, output: "Reasoning step completed." });
        } else {
          const { output } = E.executeTool(tool, prompt, fileContent);
          if (!toolsUsed.includes(tool)) toolsUsed.push(tool);
          toolOutputs.push({ tool, output, step: desc });
          steps.push({ step_number: i + 1, description: desc, tool, output });
        }
      });
    }
    const final = plan.escalate
      ? "This request needs a human reviewer before the agent can proceed. It may be ambiguous, unsupported, or outside safe operating limits."
      : E.finalAnswer(prompt, plan.steps, toolOutputs);
    return {
      task_id: ++SEQ,
      user_input: prompt,
      intent: plan.intent,
      plan: plan.steps,
      steps,
      tools_used: toolsUsed,
      final_answer: final,
      status: plan.escalate ? "escalated" : "completed",
      escalateReason: plan.escalateReason || null,
      createdAt: new Date(now - hoursAgo * 3600 * 1000),
      durationMs: Math.round(900 + Math.random() * 2600),
    };
  }

  const tasks = SEED.map(([p, h, f]) => build(p, h, f))
    .sort((a, b) => b.createdAt - a.createdAt);

  // ---- Analytics (reusable so dashboard updates as new tasks run) ----
  function computeAnalytics(list) {
    const total = list.length || 1;
    const completed = list.filter((t) => t.status === "completed").length;
    const escalated = list.filter((t) => t.status === "escalated").length;
    const successRate = Math.round((completed / total) * 100);
    const toolsInvoked = list.reduce((s, t) => s + t.tools_used.length, 0);
    const avgSteps = (list.reduce((s, t) => s + t.steps.length, 0) / total);
    const avgDuration = (list.reduce((s, t) => s + (t.durationMs || 1500), 0) / total) / 1000;

    const toolUsage = { calculator: 0, web_search: 0, file_reader: 0, reminder: 0, none: 0 };
    list.forEach((t) => {
      if (t.tools_used.length === 0) toolUsage.none += 1;
      t.tools_used.forEach((tool) => { toolUsage[tool] = (toolUsage[tool] || 0) + 1; });
    });

    const DAYS = 10;
    const trend = [];
    const nowMs = Date.now();
    for (let d = DAYS - 1; d >= 0; d--) {
      const dayStart = new Date(nowMs - d * 86400000); dayStart.setHours(0, 0, 0, 0);
      const dayEnd = new Date(dayStart.getTime() + 86400000);
      const inDay = list.filter((t) => t.createdAt >= dayStart && t.createdAt < dayEnd);
      trend.push({
        date: dayStart,
        label: dayStart.toLocaleDateString(undefined, { weekday: "short" }),
        dayNum: dayStart.getDate(),
        count: inDay.length,
        completed: inDay.filter((t) => t.status === "completed").length,
        escalated: inDay.filter((t) => t.status === "escalated").length,
      });
    }
    return { stats: { total: list.length, completed, escalated, successRate, toolsInvoked, avgSteps, avgDuration }, toolUsage, trend };
  }

  const initial = computeAnalytics(tasks);

  window.AgentData = {
    tasks,
    stats: initial.stats,
    toolUsage: initial.toolUsage,
    trend: initial.trend,
    compute: computeAnalytics,
    SAMPLE_DOC,
    nextId: () => ++SEQ,
  };
})();
