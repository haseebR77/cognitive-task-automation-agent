/* pages2.jsx — History, Tools, Settings pages */
const { useState: p2State, useMemo: p2Memo } = React;

/* ---------------- History ---------------- */
function History({ tasks, onOpenDetail }) {
  const [q, setQ] = p2State("");
  const [filter, setFilter] = p2State("all");

  const rows = p2Memo(() => {
    let r = tasks;
    if (filter !== "all") r = r.filter((t) => t.status === filter);
    const term = q.trim().toLowerCase();
    if (term) r = r.filter((t) => t.user_input.toLowerCase().includes(term) || t.intent.toLowerCase().includes(term));
    return r;
  }, [tasks, q, filter]);

  const FILTERS = [
    { id: "all", label: "All" },
    { id: "completed", label: "Completed" },
    { id: "escalated", label: "Review" },
  ];

  return (
    <div className="page-anim">
      <div className="hist-toolbar">
        <label className="searchbar">
          {NAV_ICON.search}
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search tasks by request or intent…" />
        </label>
        <div className="filters">
          {FILTERS.map((f) => (
            <button key={f.id} className={"fchip" + (filter === f.id ? " on" : "")} onClick={() => setFilter(f.id)}>{f.label}</button>
          ))}
        </div>
      </div>

      <div className="ttable rise">
        <div className="thead">
          <span>Task</span><span>Request</span><span>Tools</span><span>When</span><span>Status</span>
        </div>
        {rows.length === 0 ? (
          <div className="hist-empty2">{tasks.length === 0 ? "No tasks yet — run a task and it will appear here." : "No tasks match your search."}</div>
        ) : rows.map((t) => (
          <button className="trow" key={t.task_id} onClick={() => onOpenDetail(t)}>
            <span className="trow-id tnum">#{t.task_id}</span>
            <span className="trow-input">{t.user_input}</span>
            <span className="trow-tools">
              {t.tools_used.length === 0 ? <span style={{ fontSize: 11, color: "var(--c-ghost)", fontFamily: "var(--mono)" }}>—</span>
                : t.tools_used.map((tool) => <span key={tool} className={"tt " + tool} title={TOOL_META[tool] ? TOOL_META[tool].label : tool}></span>)}
            </span>
            <span className="trow-date">{fmtRel(t.createdAt)}</span>
            <span><Pill status={t.status} /></span>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Tools ---------------- */
function ToolTry({ tool, placeholder }) {
  const [val, setVal] = p2State("");
  const [out, setOut] = p2State("");
  const go = () => {
    if (!val.trim()) return;
    const r = window.AgentEngine.executeTool(tool, val, null);
    let text = r.output;
    if (tool === "web_search") text = text.split("\n").slice(0, 7).join("\n");
    setOut(text);
  };
  return (
    <div className="tool-try">
      <div className="tool-try-row">
        <input value={val} onChange={(e) => setVal(e.target.value)} onKeyDown={(e) => e.key === "Enter" && go()} placeholder={placeholder} />
        <button className="btn btn-accent" onClick={go}>Run</button>
      </div>
      {out && <div className="tool-try-out">{out}</div>}
    </div>
  );
}

function Tools({ tasks }) {
  const usage = p2Memo(() => window.AgentData.compute(tasks).toolUsage, [tasks]);
  const CARDS = [
    { id: "calculator", name: "Safe Expression Calculator", sub: "calculator()", desc: "Evaluates arithmetic via AST parsing — addition, subtraction, multiplication, division, modulo, powers, brackets, and percentage-of expressions. No unsafe eval.", tags: ["+ − × ÷", "% of", "powers", "brackets"], try: "e.g. 25% of 4800" },
    { id: "web_search", name: "Web Retrieval Tool", sub: "web_search()", desc: "Searches the web and returns ranked results with titles, snippets, and sources, then summarizes the key findings for the final answer.", tags: ["ranked results", "snippets", "summary"], try: "e.g. benefits of AI agents" },
    { id: "file_reader", name: "Document Parser Tool", sub: "file_reader()", desc: "Extracts text from uploaded .txt, .pdf, and .docx files, identifies key points, and feeds the content into the agent's analysis steps.", tags: [".txt", ".pdf", ".docx"], try: null },
    { id: "reminder", name: "Reminder Tool", sub: "reminder()", desc: "Schedules timed alerts from natural language — e.g. “remind me in 1 minute to drink water”. Fires a sound and desktop notification when due.", tags: ["timed alerts", "sound", "notifications"], try: "e.g. remind me in 1 minute to drink water" },
    { id: "logger", name: "Task Audit Logger", sub: "task_logger()", desc: "Persists every task, plan, tool invocation, and final status to the store so the dashboard and history stay complete and auditable.", tags: ["tasks", "tool logs", "files"], try: null },
  ];
  const count = (id) => id === "logger" ? tasks.length : (usage[id] || 0);
  return (
    <div className="page-anim">
      <div className="tools-grid">
        {CARDS.map((c, i) => (
          <div className="toolcard rise" key={c.id} style={{ animationDelay: `${i * 80}ms` }}>
            <div className="toolcard-top">
              <span className={"toolcard-ico " + c.id}>{c.id === "logger" ? NAV_ICON.log : (TOOL_META[c.id] ? TOOL_META[c.id].icon : NAV_ICON.tools)}</span>
              <div>
                <h3>{c.name}</h3>
                <p className="toolcard-sub">{c.sub}</p>
              </div>
            </div>
            <p>{c.desc}</p>
            <div className="toolcard-tags">{c.tags.map((t) => <span className="ttag" key={t}>{t}</span>)}</div>
            <div className="toolcard-foot">
              <span className="toolcard-stat tnum">{count(c.id)} {c.id === "logger" ? "records" : "invocations"}</span>
              <span className="spill completed" style={{ marginLeft: "auto" }}><span className="d"></span>Active</span>
            </div>
            {c.try && <ToolTry tool={c.id} placeholder={c.try} />}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Settings ---------------- */
function Settings({ theme, setTheme, accent, setAccent, density, setDensity, accentOptions, stats }) {
  return (
    <div className="page-anim">
      <div className="settings-grid">
        <div className="card2 rise">
          <div className="card2-head"><span className="sec-k"><i className="sec-tick"></i>Appearance</span></div>
          <div className="card2-body" style={{ padding: 0 }}>
            <div className="set-row">
              <div className="set-info"><h4>Theme</h4><p>Switch between the light and dark console looks.</p></div>
              <div className="set-control">
                <div className="seg">
                  {["Light", "Dark"].map((t) => (
                    <button key={t} className={theme === t ? "on" : ""} onClick={() => setTheme(t)}>{t}</button>
                  ))}
                </div>
              </div>
            </div>
            <div className="set-row">
              <div className="set-info"><h4>Accent color</h4><p>Used for highlights, charts, and primary actions.</p></div>
              <div className="set-control">
                <div className="swatches">
                  {accentOptions.map((c) => (
                    <button key={c} className={"swatch" + (accent === c ? " on" : "")} style={{ background: c }} onClick={() => setAccent(c)} aria-label={c}></button>
                  ))}
                </div>
              </div>
            </div>
            <div className="set-row">
              <div className="set-info"><h4>Density</h4><p>Compact tightens spacing to fit more on screen.</p></div>
              <div className="set-control">
                <div className="seg">
                  {["Balanced", "Compact"].map((d) => (
                    <button key={d} className={density === d ? "on" : ""} onClick={() => setDensity(d)}>{d}</button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        <ReminderSettings />

        <div className="card2 rise" style={{ animationDelay: "100ms" }}>
          <div className="card2-head"><span className="sec-k"><i className="sec-tick"></i>Agent Runtime</span></div>
          <div className="card2-body about-card">
            <div className="about-row"><span className="k">Mode</span><span className="v">Standalone · rule-based fallback</span></div>
            <div className="about-row"><span className="k">Language model gateway</span><span className="v">offline · no API key</span></div>
            <div className="about-row"><span className="k">Tasks in store</span><span className="v tnum">{stats.total}</span></div>
            <div className="about-row"><span className="k">Tool invocations logged</span><span className="v tnum">{stats.toolsInvoked}</span></div>
            <div className="about-row"><span className="k">Pipeline</span><span className="v">Understand → Plan → Execute → Answer</span></div>
            <div className="about-row"><span className="k">Version</span><span className="v">1.0.0</span></div>
          </div>
        </div>
      </div>
    </div>
  );
}

Object.assign(window, { History, Tools, Settings });
