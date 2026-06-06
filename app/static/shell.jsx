/* shell.jsx — sidebar, page topbar, task detail modal, shared helpers */
const { useState: shState, useEffect: shEffect } = React;

const NAV_ICON = {
  dashboard: <svg viewBox="0 0 24 24" fill="none"><rect x="3" y="3" width="7.5" height="9" rx="1.6" stroke="currentColor" strokeWidth="1.6"/><rect x="13.5" y="3" width="7.5" height="6" rx="1.6" stroke="currentColor" strokeWidth="1.6"/><rect x="13.5" y="12" width="7.5" height="9" rx="1.6" stroke="currentColor" strokeWidth="1.6"/><rect x="3" y="15" width="7.5" height="6" rx="1.6" stroke="currentColor" strokeWidth="1.6"/></svg>,
  console: <svg viewBox="0 0 24 24" fill="none"><rect x="3" y="4.5" width="18" height="15" rx="2.5" stroke="currentColor" strokeWidth="1.6"/><path d="M7 9.5l2.5 2.5L7 14.5M12.5 14.5h4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>,
  composer: <svg viewBox="0 0 24 24" fill="none"><path d="M4 7h10M4 12h7M4 17h5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/><path d="M14.5 16.5l5-5 2 2-5 5H14.5v-2z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"/></svg>,
  history: <svg viewBox="0 0 24 24" fill="none"><path d="M12 8v4.5l3 1.8M3.5 12a8.5 8.5 0 101.6-5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/><path d="M5 3.5V8h4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>,
  tools: <svg viewBox="0 0 24 24" fill="none"><path d="M14.5 6.5a3.5 3.5 0 00-4.9 4.2L4 16.3a2 2 0 102.8 2.8l5.6-5.6a3.5 3.5 0 004.6-4.4l-2.3 2.3-2.1-.5-.5-2.1 2.4-2.3z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/></svg>,
  settings: <svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.6"/><path d="M19 12a7 7 0 00-.13-1.3l1.7-1.3-1.7-3-2 .8a7 7 0 00-2.3-1.3L14.2 3H9.8l-.4 2.6a7 7 0 00-2.3 1.3l-2-.8-1.7 3 1.7 1.3A7 7 0 005 12a7 7 0 00.13 1.3l-1.7 1.3 1.7 3 2-.8a7 7 0 002.3 1.3l.4 2.6h4.4l.4-2.6a7 7 0 002.3-1.3l2 .8 1.7-3-1.7-1.3A7 7 0 0019 12z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round"/></svg>,
  sun: <svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.7"/><path d="M12 2.5v2.5M12 19v2.5M4.2 4.2l1.8 1.8M18 18l1.8 1.8M2.5 12H5M19 12h2.5M4.2 19.8L6 18M18 6l1.8-1.8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/></svg>,
  moon: <svg viewBox="0 0 24 24" fill="none"><path d="M20 14.5A8 8 0 019.5 4a7 7 0 102.6 13.6 8 8 0 007.9-3.1z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"/></svg>,
  drop: <svg viewBox="0 0 24 24" fill="none"><path d="M12 3.5s6 6.3 6 10.2a6 6 0 11-12 0C6 9.8 12 3.5 12 3.5z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"/></svg>,
  search: <svg viewBox="0 0 24 24" fill="none"><circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="1.7"/><path d="M20 20l-3.5-3.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/></svg>,
  plus: <svg viewBox="0 0 24 24" fill="none"><path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"/></svg>,
  calc: <svg viewBox="0 0 24 24" fill="none"><rect x="5" y="3" width="14" height="18" rx="2.5" stroke="currentColor" strokeWidth="1.6"/><path d="M8 7h8M8 11h2M11.5 11h1M14 11h2M8 14.5h2M11.5 14.5h1M14 14.5h2M8 18h2M11.5 18h1M14 18h2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/></svg>,
  globe: <svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.6"/><path d="M3.5 12h17M12 3.5c2.5 2.4 2.5 14.6 0 17M12 3.5c-2.5 2.4-2.5 14.6 0 17" stroke="currentColor" strokeWidth="1.4"/></svg>,
  doc: <svg viewBox="0 0 24 24" fill="none"><path d="M13 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V9l-6-6z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/><path d="M13 3v6h6M9 13h6M9 16.5h4" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/></svg>,
  log: <svg viewBox="0 0 24 24" fill="none"><path d="M4 7h16M4 12h16M4 17h10" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/><circle cx="18.5" cy="17" r="2.2" stroke="currentColor" strokeWidth="1.5"/></svg>,
  bell: <svg viewBox="0 0 24 24" fill="none"><path d="M12 3.5a5.5 5.5 0 00-5.5 5.5c0 4.5-1.5 6-2.5 7h16c-1-1-2.5-2.5-2.5-7A5.5 5.5 0 0012 3.5z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"/><path d="M10 18.5a2 2 0 004 0" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/></svg>,
};

const TOOL_META = {
  calculator: { label: "Calculator", icon: NAV_ICON.calc },
  web_search: { label: "Web Search", icon: NAV_ICON.globe },
  file_reader: { label: "File Reader", icon: NAV_ICON.doc },
  reminder: { label: "Reminder Tool", icon: NAV_ICON.bell },
};

function fmtRel(d) {
  const diff = (Date.now() - d) / 60000;
  if (diff < 1) return "just now";
  if (diff < 60) return `${Math.round(diff)}m ago`;
  if (diff < 1440) return `${Math.round(diff / 60)}h ago`;
  const days = Math.round(diff / 1440);
  if (days < 8) return `${days}d ago`;
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
function fmtDateTime(d) {
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" }) + " · " +
    d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

function Pill({ status }) {
  const label = { completed: "Done", escalated: "Review", running: "Running" }[status] || status;
  return <span className={"spill " + status}><span className="d"></span>{label}</span>;
}

const NAV = [
  { id: "dashboard", label: "Dashboard", icon: NAV_ICON.dashboard },
  { id: "composer", label: "Task Composer", icon: NAV_ICON.composer },
  { id: "console", label: "Execution Console", icon: NAV_ICON.console },
  { id: "history", label: "History", icon: NAV_ICON.history },
  { id: "tools", label: "Tools", icon: NAV_ICON.tools },
  { id: "settings", label: "Settings", icon: NAV_ICON.settings },
];

function Sidebar({ route, setRoute, taskCount, theme, setTheme, connection }) {
  const live = connection === "live";
  return (
    <aside className="sidebar">
      <div className="sb-brand">
        <div className="sb-mark">{Icon.logo}</div>
        <div className="sb-brand-text">
          <p className="sb-brand-eyebrow">Execution Suite</p>
          <p className="sb-brand-name">Cognitive Agent</p>
        </div>
      </div>

      <nav className="sb-nav">
        <div className="sb-section">Workspace</div>
        {NAV.map((n) => (
          <button key={n.id} className={"sb-item" + (route === n.id ? " active" : "")} onClick={() => setRoute(n.id)}>
            {n.icon}<span>{n.label}</span>
            {n.id === "history" && <span className="sb-badge tnum">{taskCount}</span>}
          </button>
        ))}
      </nav>

      <div className="sb-foot">
        <div className="sb-appearance">
          <span className="sb-theme-label">Appearance</span>
          <button
            className={"theme-switch" + (theme === "Dark" ? " is-on" : "")}
            role="switch"
            aria-checked={theme === "Dark"}
            onClick={() => setTheme(theme === "Dark" ? "Light" : "Dark")}
            title={theme === "Dark" ? "Switch to light mode" : "Switch to dark mode"}
          >
            <span className="ts-info">
              <span className="ts-ico">{theme === "Dark" ? NAV_ICON.moon : NAV_ICON.sun}</span>
              <span className="ts-label">{theme === "Dark" ? "Dark mode" : "Light mode"}</span>
            </span>
            <span className="ts-track"><span className="ts-knob" style={{ left: theme === "Dark" ? "19.5px" : "2.5px" }}></span></span>
          </button>
        </div>
        <div className={"sb-mode" + (live ? " is-live" : "")}><span className="dot"></span>{live ? "Connected · live agent" : "Standalone · offline"}</div>
      </div>
    </aside>
  );
}

function Topbar2({ eyebrow, title, children }) {
  return (
    <div className="topbar2">
      <div className="tb-titles">
        <p className="tb-eyebrow">{eyebrow}</p>
        <h1 className="tb-title">{title}</h1>
      </div>
      {children && <div className="tb-actions">{children}</div>}
    </div>
  );
}

/* Task detail modal */
function TaskModal({ task, onClose }) {
  shEffect(() => {
    const h = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
  }, []);
  if (!task) return null;
  const tools = task.tools_used || [];
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <p className="mh-id tnum">TASK #{task.task_id}</p>
            <h3>{task.intent}</h3>
          </div>
          <Pill status={task.status} />
          <button className="modal-close" onClick={onClose}>{Icon.x}</button>
        </div>
        <div className="modal-body">
          <div className="md-sec">
            <span className="sec-k"><i className="sec-tick"></i>Request</span>
            <p className="md-prompt">{task.user_input}</p>
          </div>

          {tools.length > 0 && (
            <div className="md-sec">
              <span className="sec-k"><i className="sec-tick"></i>Tools</span>
              <div className="tools-row" style={{ marginTop: 9 }}>
                {tools.map((t) => <span key={t} className={"tool-pill " + t}><span className="tdot"></span>{TOOL_META[t] ? TOOL_META[t].label : t}</span>)}
              </div>
            </div>
          )}

          <div className="md-sec">
            <span className="sec-k"><i className="sec-tick"></i>Plan <span className="sec-c tnum">{task.plan.length}</span></span>
            <ol className="plan-list" style={{ marginTop: 9 }}>
              {task.plan.map((p, i) => (
                <li className="plan-item" key={i}><span className="plan-num tnum">{i + 1}</span><span className="plan-text">{p}</span></li>
              ))}
            </ol>
          </div>

          <div className="md-sec">
            <span className="sec-k"><i className="sec-tick"></i>Step log</span>
            <div className="steps" style={{ marginTop: 9 }}>
              {task.steps.map((s, i) => <Step key={i} step={s} defaultOpen={false} />)}
            </div>
          </div>

          <div className="md-sec">
            <span className="sec-k"><i className="sec-tick"></i>Response</span>
            <div className="md-answer" style={{ marginTop: 9 }}>{task.final_answer}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

Object.assign(window, { NAV_ICON, TOOL_META, fmtRel, fmtDateTime, Pill, Sidebar, Topbar2, TaskModal });
