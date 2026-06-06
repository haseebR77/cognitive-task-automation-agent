/* app.jsx — multi-page Execution Suite shell */
const { useState, useEffect, useCallback } = React;

const ACCENT_MAP = {
  "#9d8fe8": { accent: "oklch(0.66 0.13 292)", ink: "oklch(0.53 0.15 291)", ring: "oklch(0.66 0.13 292 / 0.25)" },
  "#6fae9a": { accent: "oklch(0.7 0.085 165)", ink: "oklch(0.52 0.09 165)", ring: "oklch(0.7 0.085 165 / 0.25)" },
  "#e3a07f": { accent: "oklch(0.74 0.1 44)", ink: "oklch(0.56 0.12 40)", ring: "oklch(0.74 0.1 44 / 0.25)" },
  "#7fa6d8": { accent: "oklch(0.7 0.1 250)", ink: "oklch(0.54 0.12 252)", ring: "oklch(0.7 0.1 250 / 0.25)" },
};
const ACCENT_OPTIONS = Object.keys(ACCENT_MAP);

const PAGE_META = {
  dashboard: { eyebrow: "Overview", title: "Dashboard" },
  composer: { eyebrow: "Compose", title: "Task Composer" },
  console: { eyebrow: "Execution", title: "Execution Console" },
  history: { eyebrow: "Archive", title: "Task History" },
  tools: { eyebrow: "Capabilities", title: "Agent Tools" },
  settings: { eyebrow: "Preferences", title: "Settings" },
};

function App() {
  const [prefs, setPref] = usePreferences();
  const [route, setRoute] = useState("dashboard");
  const [tasks, setTasks] = useState(() => window.AgentData.tasks.slice());
  const [detail, setDetail] = useState(null);

  const addTask = useCallback((task) => setTasks((prev) => {
    const without = prev.filter((p) => String(p.task_id) !== String(task.task_id));
    return [task, ...without];
  }), []);
  const agent = useAgentRun(addTask);
  const [conn, setConn] = useState((window.AgentAPI && window.AgentAPI.mode) || "offline");

  useEffect(() => {
    let alive = true;
    if (window.AgentAPI) {
      window.AgentAPI.listTasks().then((list) => { if (alive && list && list.length) setTasks(list); }).catch(() => {});
      const off = window.AgentAPI.onMode((m) => alive && setConn(m));
      return () => { alive = false; off && off(); };
    }
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const a = ACCENT_MAP[(prefs.accent || "").toLowerCase()] || ACCENT_MAP["#9d8fe8"];
    root.style.setProperty("--accent", a.accent);
    root.style.setProperty("--accent-ink", a.ink);
    root.style.setProperty("--accent-ring", a.ring);
    root.setAttribute("data-density", prefs.density === "Compact" ? "compact" : "balanced");
    root.setAttribute("data-theme", prefs.theme === "Dark" ? "dark" : "light");
  }, [prefs.accent, prefs.density, prefs.theme]);

  const stats = window.AgentData.compute(tasks).stats;

  const quickRun = {
    run: (text) => { setRoute("composer"); agent.run(text); },
    goHistory: () => setRoute("history"),
    goCompose: () => setRoute("composer"),
  };

  const goCompose = () => setRoute("composer");

  let actions = null;
  if (route !== "composer" && route !== "settings") {
    actions = <button className="btn btn-accent" onClick={goCompose}>{NAV_ICON.plus}<span>New task</span></button>;
  }

  return (
    <div className="shell">
      <Sidebar route={route} setRoute={setRoute} taskCount={tasks.length} theme={prefs.theme} setTheme={(v) => setPref("theme", v)} connection={conn} />

      <main className="main">
        <Topbar2 eyebrow={PAGE_META[route].eyebrow} title={PAGE_META[route].title}>{actions}</Topbar2>

        {route === "composer" ? (
          <ComposerPage key="composer" agent={agent} onViewConsole={() => setRoute("console")} />
        ) : route === "console" ? (
          <ConsolePage key="console" agent={agent} onCompose={goCompose} />
        ) : (
          <div className="page">
            <div className="page-inner" key={route}>
              {route === "dashboard" && <Dashboard tasks={tasks} onOpenDetail={setDetail} onQuickRun={quickRun} />}
              {route === "history" && <History tasks={tasks} onOpenDetail={setDetail} />}
              {route === "tools" && <Tools tasks={tasks} />}
              {route === "settings" && (
                <Settings
                  theme={prefs.theme} setTheme={(v) => setPref("theme", v)}
                  accent={prefs.accent} setAccent={(v) => setPref("accent", v)}
                  density={prefs.density} setDensity={(v) => setPref("density", v)}
                  accentOptions={ACCENT_OPTIONS} stats={stats}
                />
              )}
            </div>
          </div>
        )}
      </main>

      {detail && <TaskModal task={detail} onClose={() => setDetail(null)} />}
      <ReminderToast />
    </div>
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(<App />);
