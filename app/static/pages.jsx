/* pages.jsx — Dashboard + Console pages */
const { useState: pState, useEffect: pEffect, useRef: pRef, useCallback: pCb, useMemo: pMemo } = React;

const CHART_COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];

/* ---------------- Dashboard ---------------- */
function KpiCard({ icon, value, unit, label, delta, deltaDir, decimals, idx }) {
  const shown = useCountUp(value, { duration: 1000 + idx * 120, decimals: decimals || 0 });
  return (
    <div className="kpi rise" style={{ animationDelay: `${idx * 70}ms` }}>
      <div className="kpi-top">
        <span className="kpi-ico">{icon}</span>
        {delta && <span className={"kpi-delta " + deltaDir}>{delta}</span>}
      </div>
      <div className="kpi-num">{shown}{unit && <span className="unit">{unit}</span>}</div>
      <div className="kpi-label">{label}</div>
    </div>
  );
}

function Dashboard({ tasks, onOpenDetail, onQuickRun }) {
  const a = pMemo(() => window.AgentData.compute(tasks), [tasks]);
  const recent = tasks.slice(0, 5);
  const [quick, setQuick] = pState("");

  const toolSegs = [
    { label: "Calculator", value: a.toolUsage.calculator || 0, color: "var(--chart-1)" },
    { label: "Web Search", value: a.toolUsage.web_search || 0, color: "var(--chart-2)" },
    { label: "File Reader", value: a.toolUsage.file_reader || 0, color: "var(--chart-3)" },
    { label: "Reasoning only", value: a.toolUsage.none || 0, color: "var(--chart-4)" },
  ].filter((s) => s.value > 0);

  const trendData = a.trend.map((d) => ({ label: d.label, value: d.count }));
  const statusBars = [
    { label: "Completed", value: a.stats.completed, color: "var(--chart-2)" },
    { label: "Escalated for review", value: a.stats.escalated, color: "var(--chart-3)" },
  ];

  const QUICK = [
    "Calculate 25% of 4800 and explain the result",
    "Search the web for benefits of AI agents",
    "Make a plan for completing my assignment",
  ];

  return (
    <div className="page-anim">
      <div className="kpi-row">
        <KpiCard idx={0} icon={NAV_ICON.console} value={a.stats.total} label="Tasks executed" />
        <KpiCard idx={1} icon={NAV_ICON.dashboard} value={a.stats.successRate} unit="%" label="Success rate" />
        <KpiCard idx={2} icon={NAV_ICON.tools} value={a.stats.toolsInvoked} label="Tool invocations" />
        <KpiCard idx={3} icon={NAV_ICON.history} value={a.stats.avgSteps} decimals={1} label="Avg steps / task" />
      </div>

      {tasks.length === 0 ? (
        <div className="dash-empty card2 rise" style={{ animationDelay: "120ms" }}>
          <div className="dash-empty-art">{NAV_ICON.dashboard}</div>
          <h3>No tasks yet</h3>
          <p>Run a task and your execution metrics, tool usage, and history will populate here automatically.</p>
          <button className="btn btn-accent" onClick={() => onQuickRun.goCompose()}>{NAV_ICON.composer}<span>Run your first task</span></button>
        </div>
      ) : (
      <div className="dash-grid">
        <div className="card2 col-span-2 rise" style={{ animationDelay: "120ms" }}>
          <div className="card2-head">
            <span className="sec-k"><i className="sec-tick"></i>Execution Volume</span>
            <span className="spacer"></span>
            <span className="sec-c tnum">last 10 days</span>
          </div>
          <div className="card2-body">
            <AreaChart data={trendData} height={170} />
            <div className="chart-xlabels">
              {a.trend.filter((_, i) => i % 2 === 0).map((d, i) => <span key={i}>{d.label} {d.dayNum}</span>)}
            </div>
          </div>
        </div>

        <div className="card2 rise" style={{ animationDelay: "190ms" }}>
          <div className="card2-head"><span className="sec-k"><i className="sec-tick"></i>Tool Usage</span></div>
          <div className="card2-body">
            <div className="donut-wrap">
              <Donut segments={toolSegs} size={132} stroke={18} centerLabel={a.stats.toolsInvoked} centerSub="calls" />
              <div className="legend">
                {toolSegs.map((s, i) => (
                  <div className="legend-item" key={i}>
                    <span className="legend-dot" style={{ background: s.color }}></span>
                    <span className="legend-label">{s.label}</span>
                    <span className="legend-val tnum">{s.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="card2 col-span-2 rise" style={{ animationDelay: "260ms" }}>
          <div className="card2-head">
            <span className="sec-k"><i className="sec-tick"></i>Recent Tasks</span>
            <span className="spacer"></span>
            <button className="head-act" onClick={() => onQuickRun.goHistory()}>View all</button>
          </div>
          <div className="card2-body">
            <div className="recent">
              {recent.map((t) => {
                const tool = t.tools_used[0];
                const meta = tool ? TOOL_META[tool] : null;
                const cls = tool || "none";
                return (
                  <button className="recent-row" key={t.task_id} onClick={() => onOpenDetail(t)}>
                    <span className={"recent-icon tool-pill " + cls} style={{ padding: 0, width: 30, height: 30 }}>
                      {meta ? meta.icon : NAV_ICON.console}
                    </span>
                    <span className="recent-main">
                      <span className="recent-title">{t.user_input}</span>
                      <span className="recent-meta">#{t.task_id} · {fmtRel(t.createdAt)} · {t.steps.length} steps</span>
                    </span>
                    <span className="recent-status"><Pill status={t.status} /></span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="card2 rise" style={{ animationDelay: "330ms" }}>
          <div className="card2-head"><span className="sec-k"><i className="sec-tick"></i>Quick Run</span></div>
          <div className="card2-body quickrun">
            <textarea value={quick} onChange={(e) => setQuick(e.target.value)} placeholder="Describe a task to run…" />
            <div className="quickrun-row">
              <button className="btn btn-accent" style={{ flex: 1, justifyContent: "center" }}
                onClick={() => onQuickRun.run(quick.trim() || QUICK[0])}>
                {NAV_ICON.composer}<span>Run task</span>
              </button>
            </div>
            <div className="quickrun-chips">
              {QUICK.map((q, i) => (
                <button key={i} className="fchip" style={{ fontSize: 11, padding: "5px 10px" }} onClick={() => setQuick(q)}>
                  {["Calculator", "Web search", "Planning"][i]}
                </button>
              ))}
            </div>
            <div style={{ marginTop: 14, paddingTop: 14, borderTop: "1px solid var(--c-border-soft)" }}>
              <span className="sec-k" style={{ marginBottom: 10, display: "flex" }}><i className="sec-tick"></i>Outcome split</span>
              <BarList items={statusBars} />
            </div>
          </div>
        </div>
      </div>
      )}
    </div>
  );
}

/* ---------------- Console page (run engine) ---------------- */
function buildRun(userInput, fileContent) {
  const hasFile = !!(fileContent && fileContent.trim());
  const plan = window.AgentEngine.createPlan(userInput, hasFile);
  const steps = [], toolsUsed = [], toolOutputs = [];
  if (!plan.escalate) {
    plan.steps.forEach((desc, i) => {
      const tool = (plan.tools[i] || "none").toLowerCase();
      if (tool === "none") steps.push({ step_number: i + 1, description: desc, tool: null, output: "Reasoning step completed." });
      else {
        const { output } = window.AgentEngine.executeTool(tool, userInput, fileContent);
        if (!toolsUsed.includes(tool)) toolsUsed.push(tool);
        toolOutputs.push({ tool, output, step: desc });
        steps.push({ step_number: i + 1, description: desc, tool, output });
      }
    });
  }
  const final = plan.escalate
    ? "This request needs a human reviewer before the agent can proceed. It may be ambiguous, unsupported, or outside safe operating limits."
    : window.AgentEngine.finalAnswer(userInput, plan.steps, toolOutputs);
  return {
    task_id: window.AgentData.nextId(), user_input: userInput, intent: plan.intent, plan: plan.steps,
    steps, tools_used: toolsUsed, final_answer: final, status: plan.escalate ? "escalated" : "completed",
    escalateReason: plan.escalateReason || null, createdAt: new Date(), durationMs: 1500,
  };
}

/* Shared run state — lifted to App so Composer and Console pages stay in sync */
function useAgentRun(onComplete) {
  const [taskText, setTaskText] = pState("");
  const [file, setFile] = pState(null);
  const [fileContent, setFileContent] = pState(null);
  const [busy, setBusy] = pState(false);
  const [phase, setPhase] = pState(-1);
  const [cstate, setCstate] = pState("empty");
  const [result, setResult] = pState(null);
  const timers = pRef([]);
  const clearTimers = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  pEffect(() => () => clearTimers(), []);

  const onFile = (f) => {
    setFile({ name: f.name, sizeLabel: f.size < 1024 ? `${f.size} B` : `${(f.size / 1024).toFixed(1)} KB` });
    const reader = new FileReader();
    reader.onload = (e) => setFileContent(String(e.target.result || window.AgentData.SAMPLE_DOC).slice(0, 4000) || window.AgentData.SAMPLE_DOC);
    reader.onerror = () => setFileContent(window.AgentData.SAMPLE_DOC);
    try { reader.readAsText(f); } catch { setFileContent(window.AgentData.SAMPLE_DOC); }
  };
  const removeFile = () => { setFile(null); setFileContent(null); };

  // Animate a finished task object (from backend or fallback) with streamed steps.
  const animate = (fin) => {
    setResult({ ...fin, status: "running", steps: [] }); setCstate("running"); setPhase(0);
    if (fin.status === "escalated") {
      timers.current.push(setTimeout(() => setPhase(1), 360));
      timers.current.push(setTimeout(() => setPhase(2), 720));
      timers.current.push(setTimeout(() => {
        setResult(fin); setCstate("escalated"); setPhase(-1); setBusy(false); onComplete(fin);
      }, 1100));
      return;
    }
    const total = fin.steps.length;
    timers.current.push(setTimeout(() => { setPhase(1); }, 420));
    let acc = 780;
    timers.current.push(setTimeout(() => setPhase(2), acc));
    fin.steps.forEach((step, idx) => {
      const d = acc + idx * 520;
      timers.current.push(setTimeout(() => setResult((r) => ({ ...r, steps: [...fin.steps.slice(0, idx).map(s => ({ ...s })), { ...step, state: "running" }] })), d));
      timers.current.push(setTimeout(() => setResult((r) => ({ ...r, steps: fin.steps.slice(0, idx + 1).map(s => ({ ...s })) })), d + 300));
    });
    const answerAt = acc + total * 520 + 200;
    timers.current.push(setTimeout(() => setPhase(3), answerAt - 120));
    timers.current.push(setTimeout(() => {
      setResult(fin); setCstate("result"); setPhase(4); setBusy(false); onComplete(fin);
      if (window.PlanReminders) window.PlanReminders.processTaskResult(fin);
    }, answerAt));
    timers.current.push(setTimeout(() => setPhase(-1), answerAt + 1400));
  };

  // Returns true if a run actually started (passed validation)
  const run = pCb((overrideText) => {
    const text = (typeof overrideText === "string" ? overrideText : taskText).trim();
    if (!text && !file) { setTimeout(() => document.getElementById("taskInput")?.focus(), 30); return false; }
    const input = text || "Summarize this uploaded document and find key points";
    if (typeof overrideText === "string") setTaskText(overrideText);
    clearTimers(); setBusy(true);
    setResult(null); setCstate("running"); setPhase(0);
    // Source the result from the backend (with graceful offline fallback), then stream it.
    window.AgentAPI.runTask(input, file ? (fileContent || window.AgentData.SAMPLE_DOC) : null, file && file.name)
      .then((fin) => animate(fin))
      .catch(() => animate(window.buildRun(input, file ? (fileContent || window.AgentData.SAMPLE_DOC) : null)));
    return true;
  }, [taskText, file, fileContent, onComplete]);

  return { taskText, setTaskText, file, onFile, removeFile, busy, phase, cstate, result, run };
}

const FLOW_STEPS = [
  ["Understand", "Parses your request and detects the underlying intent."],
  ["Plan", "Drafts an ordered, tool-aware execution strategy."],
  ["Execute", "Runs each step — calculator, web search, or file reader."],
  ["Answer", "Summarizes the results into a final response."],
];

const RUN_PHASES = ["Reading your request", "Drafting a plan", "Running the tools", "Composing the answer"];

/* Idle helper shown before the first run */
function ComposeHelper() {
  return (
    <div className="compose-aside">
      <div className="aside-card">
        <span className="sec-k"><i className="sec-tick"></i>What happens next</span>
        <ol className="flowsteps">
          {FLOW_STEPS.map(([title, desc], i) => (
            <li className="flowstep" key={i}>
              <span className="flowstep-num tnum">{i + 1}</span>
              <div className="flowstep-body">
                <p className="flowstep-t">{title}</p>
                <p className="flowstep-d">{desc}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
      <div className="aside-tip">
        <span className="tip-ico">{NAV_ICON.console}</span>
        <p>Your answer appears here. To watch every step run live, open the <strong>Execution Console</strong>.</p>
      </div>
    </div>
  );
}

/* Inline response — answer-focused, shown on the Composer page */
function ComposerResponse({ agent, onViewConsole }) {
  const { cstate, phase, result, busy } = agent;
  const running = cstate === "running";
  const tools = (result && result.tools_used) || [];
  const phaseIdx = phase < 0 ? 0 : Math.min(phase, 3);

  return (
    <div className="response-panel">
      <div className="response-head">
        <div className="resp-titles">
          <span className="resp-eyebrow">Agent Response</span>
          {result && <span className="resp-id tnum">Task #{result.task_id}</span>}
        </div>
        <span className="resp-spacer"></span>
        {result && <Pill status={running ? "running" : result.status} />}
      </div>

      <div className="response-pipe"><Pipeline phase={phase} /></div>

      <div className="response-body scroll">
        {!result && running && (
          <div className="resp-block">
            <span className="resp-k">Status</span>
            <div className="resp-thinking">
              <span className="resp-spinner"></span>
              <span className="resp-thinking-t">Sending task to the agent…</span>
            </div>
          </div>
        )}
        {result && (
          <React.Fragment>
            <div className="resp-block">
              <span className="resp-k">Intent</span>
              <p className="resp-intent">{result.intent}</p>
            </div>

            {tools.length > 0 && (
              <div className="resp-block">
                <span className="resp-k">Tools</span>
                <div className="tools-row">
                  {tools.map((t) => (
                    <span key={t} className={"tool-pill " + t}><span className="tdot"></span>{TOOL_META[t] ? TOOL_META[t].label : t}</span>
                  ))}
                </div>
              </div>
            )}

            <div className="resp-block">
              <span className="resp-k">{cstate === "escalated" ? "Escalation" : "Answer"}</span>
              {running ? (
                <div className="resp-thinking">
                  <span className="resp-spinner"></span>
                  <span className="resp-thinking-t">{RUN_PHASES[phaseIdx]}…</span>
                </div>
              ) : (
                <div className={"resp-answer" + (cstate === "escalated" ? " esc" : "")}>{renderAnswer(result.final_answer)}</div>
              )}
            </div>

            {!running && cstate === "result" && window.PlanReminders && (
              window.PlanReminders.isReminderRequest(result.user_input) || window.PlanReminders.isPlanningTask(result)
            ) && (
              <div className="resp-reminder-note">
                <span className="resp-reminder-dot"></span>
                {window.PlanReminders.isReminderRequest(result.user_input)
                  ? "Reminder scheduled — you'll get a sound and notification when it's time."
                  : "Plan step reminders scheduled — you'll get a sound and notification for each step."}
              </div>
            )}
          </React.Fragment>
        )}
      </div>

      <div className="response-foot">
        <span className="resp-hint">{running ? "Streaming live in the console" : "Want the full breakdown?"}</span>
        <button className="resp-link" onClick={onViewConsole}>
          {NAV_ICON.console}<span>{running ? "Watch in Execution Console" : "View full execution log"}</span>
          <svg viewBox="0 0 24 24" fill="none" width="14" height="14"><path d="M5 12h13M13 6l6 6-6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>
        </button>
      </div>
    </div>
  );
}

/* ---------------- Composer page (compose + inline answer) ---------------- */
function ComposerPage({ agent, onViewConsole }) {
  const handleRun = () => { agent.run(); };
  const showResponse = agent.busy || agent.cstate !== "empty";
  return (
    <div className="page page-anim">
      <div className="page-inner">
        <div className={"compose-stage" + (showResponse ? " has-response" : "")}>
          <div className="compose-main">
            <Composer value={agent.taskText} onChange={agent.setTaskText} file={agent.file}
              onFile={agent.onFile} onRemoveFile={agent.removeFile} onRun={handleRun} busy={agent.busy} />
          </div>
          {showResponse
            ? <ComposerResponse agent={agent} onViewConsole={onViewConsole} />
            : <ComposeHelper />}
        </div>
      </div>
    </div>
  );
}

/* ---------------- Console page (execution view) ---------------- */
function ConsolePage({ agent, onCompose }) {
  return (
    <div className="page noscroll page-anim">
      <div className="page-inner">
        <div className="console-stage">
          <Console state={agent.cstate} phase={agent.phase} result={agent.result} busy={agent.busy} onCompose={onCompose} />
        </div>
      </div>
    </div>
  );
}

Object.assign(window, { Dashboard, useAgentRun, ComposerPage, ConsolePage, CHART_COLORS, buildRun });
