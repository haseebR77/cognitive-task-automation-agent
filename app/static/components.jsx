/* components.jsx — UI building blocks for the Execution Console */
const { useState, useRef, useEffect } = React;

/* ---------------- Icons ---------------- */
const Icon = {
  logo: <svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="1.5"/><circle cx="12" cy="12" r="2.4" fill="currentColor"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>,
  archive: <svg viewBox="0 0 24 24" fill="none"><path d="M4 8h16M5 8l.8 11a1 1 0 001 1h10.4a1 1 0 001-1L20 8M4 8l1.4-3.2a1 1 0 01.9-.6h11.4a1 1 0 01.9.6L20 8M10 12h4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>,
  compose: <svg viewBox="0 0 24 24" fill="none"><path d="M4 7h16M4 12h11M4 17h7" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/></svg>,
  console: <svg viewBox="0 0 24 24" fill="none"><rect x="3.5" y="5" width="17" height="14" rx="2.5" stroke="currentColor" strokeWidth="1.5"/><path d="M7.5 9.5l2.5 2.5-2.5 2.5M12.5 14.5h4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>,
  upload: <svg viewBox="0 0 24 24" fill="none"><path d="M12 15V4m0 0L8.5 7.5M12 4l3.5 3.5M5 16v2a2 2 0 002 2h10a2 2 0 002-2v-2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>,
  file: <svg viewBox="0 0 24 24" fill="none"><path d="M13 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V9l-6-6z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/><path d="M13 3v6h6" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/></svg>,
  x: <svg viewBox="0 0 24 24" fill="none"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/></svg>,
  play: <svg viewBox="0 0 24 24" fill="none"><path d="M6 4.5l13 7.5-13 7.5V4.5z" fill="currentColor"/></svg>,
  arrow: <svg viewBox="0 0 24 24" fill="none"><path d="M5 12h13M13 6l6 6-6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>,
  caret: <svg viewBox="0 0 24 24" fill="none"><path d="M9 6l6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>,
  check: <svg viewBox="0 0 24 24" fill="none"><path d="M5 12.5l4.5 4.5L19 7" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/></svg>,
  spinner: <svg viewBox="0 0 24 24" fill="none"><path d="M12 3a9 9 0 109 9" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"/></svg>,
  ready: <svg viewBox="0 0 24 24" fill="none"><rect x="3" y="4" width="18" height="16" rx="3" stroke="currentColor" strokeWidth="1.5"/><path d="M7 9h6M7 13h4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/><circle cx="16" cy="14.5" r="3.2" stroke="currentColor" strokeWidth="1.5"/><path d="M16 13v1.5l1 .8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/></svg>,
  warn: <svg viewBox="0 0 24 24" fill="none"><path d="M12 4.5l8.5 14.7H3.5L12 4.5z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"/><path d="M12 10v4M12 16.8v.2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg>,
};

const TOOL_LABEL = { calculator: "Calculator", web_search: "Web Search", file_reader: "File Reader", reminder: "Reminder Tool" };

/* ---------------- Top bar ---------------- */
function TopBar({ archiveCount, onOpenArchive }) {
  return (
    <header className="topbar">
      <div className="brand">
        <div className="brand-mark">{Icon.logo}</div>
        <div className="brand-text">
          <p className="brand-eyebrow">Plan-driven execution</p>
          <h1 className="brand-name">Cognitive Task Automation Agent</h1>
        </div>
      </div>
      <div className="topbar-right">
        <div className="mode-pill"><span className="dot"></span>Standalone mode · offline ready</div>
        <button className="btn-archive" onClick={onOpenArchive}>
          {Icon.archive}
          <span>Archive</span>
          {archiveCount > 0 && <span className="count tnum">{archiveCount}</span>}
        </button>
      </div>
    </header>
  );
}

/* ---------------- Composer ---------------- */
const EXAMPLES = [
  { label: "Calculator", cls: "calc", text: "Calculate 25% of 4800 and explain the result" },
  { label: "Web search", cls: "search", text: "Search the web for benefits of AI agents" },
  { label: "Document", cls: "file", text: "Summarize this uploaded document and find key points" },
  { label: "Reminder", cls: "plan", text: "Remind me after 1 minute to drink water" },
  { label: "Urgent plan", cls: "plan", text: "Make a plan for completing my assignment tonight with step reminders every 1 minute" },
];

function Composer({ value, onChange, file, onFile, onRemoveFile, onRun, busy }) {
  const fileRef = useRef(null);
  const [drag, setDrag] = useState(false);

  const pickExample = (t) => onChange(t);
  const handleKey = (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") { e.preventDefault(); onRun(); }
  };
  const onDrop = (e) => {
    e.preventDefault(); setDrag(false);
    if (e.dataTransfer.files.length) onFile(e.dataTransfer.files[0]);
  };

  return (
    <section className="panel composer">
      <div className="panel-head">
        <div className="ph-icon">{Icon.compose}</div>
        <div>
          <h2>Task Composer</h2>
          <p className="ph-sub">Describe a task or attach a document</p>
        </div>
      </div>

      <div className="composer-body">
        <div className="task-field">
          <label className="field-label" htmlFor="taskInput">Task description</label>
          <textarea
            id="taskInput" className="task-input" value={value}
            onChange={(e) => onChange(e.target.value)} onKeyDown={handleKey}
            placeholder="e.g. Calculate 25% of 4800 and explain the result"
            disabled={busy}
          />
        </div>

        <div>
          <label className="field-label">Document <span className="opt">.txt · .pdf · .docx · optional</span></label>
          {!file ? (
            <div
              className={"upload" + (drag ? " drag" : "")}
              onClick={() => fileRef.current && fileRef.current.click()}
              onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
              onDragLeave={() => setDrag(false)}
              onDrop={onDrop}
            >
              <div className="u-icon">{Icon.upload}</div>
              <div className="u-text">
                <p className="u-title">Attach a document</p>
                <p className="u-hint">Drag & drop or click to browse</p>
              </div>
              <input ref={fileRef} type="file" accept=".txt,.pdf,.docx" hidden
                onChange={(e) => e.target.files[0] && onFile(e.target.files[0])} />
            </div>
          ) : (
            <div className="filechip">
              <div className="fc-icon">{Icon.file}</div>
              <span className="fc-name">{file.name}</span>
              <span className="fc-meta tnum">{file.sizeLabel}</span>
              <button className="fc-remove" onClick={onRemoveFile} title="Remove">{Icon.x}</button>
            </div>
          )}
        </div>

        <div className="examples">
          <p className="examples-label">Quick examples</p>
          <div className="chip-row">
            {EXAMPLES.map((ex) => (
              <button key={ex.label} className="chip" onClick={() => pickExample(ex.text)} disabled={busy}>
                <span className={"cdot " + ex.cls}></span>{ex.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="composer-foot">
        <button className="btn-run" onClick={onRun} disabled={busy}>
          {busy ? <span className="spinner"></span> : Icon.play}
          {busy ? "Executing…" : "Execute Agent"}
        </button>
        <p className="btn-hint">Press <kbd>⌘</kbd> <kbd>↵</kbd> to run</p>
      </div>
    </section>
  );
}

/* ---------------- Pipeline rail ---------------- */
const PHASES = ["Understand", "Plan", "Execute", "Answer"];
function Pipeline({ phase }) {
  // phase: -1 idle, 0..3 active index, 4 = all done
  return (
    <div className="pipeline">
      {PHASES.map((p, i) => {
        const state = phase > i ? "done" : phase === i ? "active" : "";
        return (
          <React.Fragment key={p}>
            <div className={"pl-step " + state}>
              <span className="pl-node">{phase > i ? Icon.check : i + 1}</span>
              <span className="pl-label">{p}</span>
            </div>
            {i < PHASES.length - 1 && <span className={"pl-line" + (phase > i ? " filled" : "")}></span>}
          </React.Fragment>
        );
      })}
    </div>
  );
}

function StatusTag({ status }) {
  const label = { completed: "Completed", running: "Running", escalated: "Escalated", failed: "Failed" }[status] || status;
  return <span className={"status-tag " + status}><span className="sdot"></span>{label}</span>;
}

/* ---------------- Step (collapsible) ---------------- */
function Step({ step, defaultOpen }) {
  const [open, setOpen] = useState(defaultOpen);
  const tool = step.tool || "none";
  const hasOutput = step.output && step.tool;
  return (
    <div className={"step" + (open ? " open" : "")}>
      <div className="step-top" onClick={() => hasOutput && setOpen(!open)} style={{ cursor: hasOutput ? "pointer" : "default" }}>
        <span className="step-idx tnum">{String(step.step_number).padStart(2, "0")}</span>
        <span className="step-desc">{step.description}</span>
        {step.tool
          ? <span className={"step-tool " + tool}>{TOOL_LABEL[tool] || tool}</span>
          : <span className="step-tool none">reasoning</span>}
        {step.state === "running"
          ? <span className="step-state spin">{Icon.spinner}</span>
          : <span className="step-state ok">{Icon.check}</span>}
        {hasOutput && <span className="step-caret">{Icon.caret}</span>}
      </div>
      {hasOutput && open && (
        <React.Fragment>
          <div className="step-output-label">Tool output</div>
          <pre className="step-output scroll">{step.output}</pre>
        </React.Fragment>
      )}
    </div>
  );
}

/* ---------------- Result view ---------------- */
function renderAnswer(text) {
  // Bold the first line if it reads like a heading
  const lines = text.split("\n");
  return lines.map((ln, i) => {
    const isHeading = i === 0 || /^[A-Z][A-Za-z ]+:?$/.test(ln.trim()) && ln.trim().length < 40 && !ln.includes(". ");
    return <div key={i} className={isHeading && ln.trim() ? "ans-h" : ""}>{ln || "\u00A0"}</div>;
  });
}

function ResultView({ result }) {
  const tools = result.tools_used || [];
  return (
    <div className="result">
      <div className="result-col">
        <div className="brief">
          <section className="brief-sec brief-intent">
            <span className="sec-k"><i className="sec-tick"></i>Intent</span>
            <p className="intent">{result.intent}</p>
          </section>

          <section className="brief-sec brief-tools">
            <span className="sec-k"><i className="sec-tick"></i>Tools</span>
            {tools.length ? (
              <div className="tools-row">
                {tools.map((t) => (
                  <span key={t} className={"tool-pill " + t}><span className="tdot"></span>{TOOL_LABEL[t] || t}</span>
                ))}
              </div>
            ) : <span className="tool-none">Reasoning only — no external tools</span>}
          </section>

          <section className="brief-sec brief-plan">
            <span className="sec-k"><i className="sec-tick"></i>Plan<span className="sec-c tnum">{result.plan.length}</span></span>
            <div className="brief-plan-scroll scroll">
              <ol className="plan-list">
                {result.plan.map((p, i) => (
                  <li className="plan-item" key={i}>
                    <span className="plan-num tnum">{i + 1}</span>
                    <span className="plan-text">{p}</span>
                  </li>
                ))}
              </ol>
            </div>
          </section>
        </div>
      </div>

      <div className="result-col">
        <div className="logwrap">
          <div className="log-head">
            <span className="sec-k"><i className="sec-tick"></i>Execution log</span>
            <span className="sec-c tnum">{result.steps.length} steps</span>
          </div>
          <div className="log-body scroll">
            <div className="steps">
              {result.steps.map((s, i) => (
                <Step key={i} step={s} defaultOpen={!!s.tool && (i === result.steps.length - 1 || result.steps.filter(x => x.tool).length <= 2)} />
              ))}
            </div>
          </div>
        </div>

        <div className="answer">
          <div className="answer-head">
            <span className="sec-k"><i className="sec-tick"></i>Response</span>
            <span className="answer-final">{Icon.check}<span>final</span></span>
          </div>
          <div className="answer-body scroll">
            {renderAnswer(result.final_answer)}
          </div>
        </div>
      </div>
    </div>
  );
}

function EmptyState({ onCompose }) {
  return (
    <div className="empty">
      <div className="empty-inner">
        <span className="empty-status"><i className="es-dot"></i>agent idle · standing by</span>
        <h3 className="empty-title">No active execution.</h3>
        <p className="empty-copy">Compose a task and the agent will read your request, draft a plan, call only the tools it needs, and return a structured answer — each step streamed here in full.</p>
        <div className="empty-pipe">
          {["understand", "plan", "execute", "respond"].map((s, i) => (
            <React.Fragment key={s}>
              <span className="ep-node"><i></i>{s}</span>
              {i < 3 && <span className="ep-rule"></span>}
            </React.Fragment>
          ))}
        </div>
        {onCompose && (
          <button className="empty-cta" onClick={onCompose}>{Icon.compose}<span>Compose a task</span></button>
        )}
      </div>
    </div>
  );
}

function Escalation({ result }) {
  return (
    <div className="escalation">
      <div className="esc-art">{Icon.warn}</div>
      <h3>Escalated for human review</h3>
      <p>{result.final_answer}</p>
      {result.escalateReason && <div className="esc-reason">{result.escalateReason}</div>}
    </div>
  );
}

/* ---------------- Console ---------------- */
function Console({ state, phase, result, busy, onCompose }) {
  return (
    <section className="panel console">
      <div className="console-head">
        <div className="ph-icon">{Icon.console}</div>
        <div>
          <h2>Execution Console</h2>
          <p className="ph-sub">{result ? `Task ${result.task_id ? "#" + result.task_id : ""} · ${result.intent}` : "Awaiting agent execution"}</p>
        </div>
        <span className="ph-spacer" style={{ flex: 1 }}></span>
        {(busy || phase >= 0) && <Pipeline phase={phase} />}
        {result && <div style={{ marginLeft: 14 }}><StatusTag status={result.status} /></div>}
      </div>
      <div className={"console-body" + (busy ? " busy" : "")}>
        {state === "empty" && <EmptyState onCompose={onCompose} />}
        {state === "escalated" && <Escalation result={result} />}
        {(state === "result" || state === "running") && result && <ResultView result={result} />}
      </div>
    </section>
  );
}

/* ---------------- Archive drawer ---------------- */
function ArchiveDrawer({ open, items, activeId, onClose, onSelect }) {
  const drawerRef = useRef(null);
  const backdropRef = useRef(null);
  const firstRun = useRef(true);

  useEffect(() => {
    if (firstRun.current) { firstRun.current = false; return; }
    const dr = drawerRef.current, bd = backdropRef.current;
    if (!dr) return;
    // Web Animations API for the slide — but the OPEN/CLOSED resting position is
    // owned by the inline style below, never by the animation. A wall-clock cancel
    // guarantees the resting style wins even if the animation timeline stalls
    // (background tab / headless capture / dropped frames).
    const anims = [];
    try {
      if (open) {
        anims.push(dr.animate([{ transform: "translateX(100%)" }, { transform: "translateX(0)" }],
          { duration: 300, easing: "cubic-bezier(.4,0,.2,1)" }));
        if (bd) anims.push(bd.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: "ease" }));
      } else {
        anims.push(dr.animate([{ transform: "translateX(0)" }, { transform: "translateX(100%)" }],
          { duration: 240, easing: "cubic-bezier(.4,0,.2,1)" }));
        if (bd) anims.push(bd.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, easing: "ease" }));
      }
    } catch (e) { /* no-op: resting inline style still correct */ }
    const id = setTimeout(() => {
      anims.forEach((a) => { try { a.cancel(); } catch (e) { /* ignore */ } });
    }, 380);
    return () => clearTimeout(id);
  }, [open]);

  return (
    <React.Fragment>
      <div ref={backdropRef} className="backdrop" onClick={onClose}
        style={{ opacity: open ? 1 : 0, pointerEvents: open ? "auto" : "none" }}></div>
      <aside ref={drawerRef} className="drawer"
        style={{ transform: open ? "translateX(0)" : "translateX(100%)" }}>
        <div className="drawer-head">
          <div className="ph-icon">{Icon.archive}</div>
          <div style={{ flex: 1 }}>
            <h2>Execution Archive</h2>
            <p className="ph-sub">{items.length} saved task run{items.length === 1 ? "" : "s"}</p>
          </div>
          <button className="drawer-close" onClick={onClose}>{Icon.x}</button>
        </div>
        <div className="drawer-body scroll">
          {items.length === 0 ? (
            <p className="hist-empty">No tasks yet.<br />Run your first task to populate the archive.</p>
          ) : items.map((it) => (
            <button key={it.task_id} className={"hist-item" + (it.task_id === activeId ? " active" : "")} onClick={() => onSelect(it)}>
              <div className="hist-top">
                <span className="hist-id tnum">TASK #{it.task_id}</span>
                <span className={"hist-mini " + it.status}>{it.status}</span>
              </div>
              <p className="hist-input">{it.user_input}</p>
              <div className="hist-foot">
                <span className="hist-date tnum">{it.dateLabel}</span>
                <span className="hist-tools">
                  {(it.tools_used || []).map((t) => <span key={t} className={"ht " + t} title={TOOL_LABEL[t]}></span>)}
                </span>
              </div>
            </button>
          ))}
        </div>
      </aside>
    </React.Fragment>
  );
}

Object.assign(window, { Icon, TopBar, Composer, Console, ArchiveDrawer, TOOL_LABEL, Pipeline, StatusTag, renderAnswer });
