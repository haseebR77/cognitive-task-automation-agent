/* reminder-ui.jsx — in-app reminder toast + settings panel */
const { useState: rState, useEffect: rEffect } = React;

function ReminderToast() {
  const [toast, setToast] = rState(null);
  const [leaving, setLeaving] = rState(false);

  rEffect(() => {
    let hideTimer;
    const onReminder = (e) => {
      const d = e.detail || {};
      if (d.kind === "scheduled") {
        const parts = [];
        if (d.reminderCount) parts.push(`${d.reminderCount} reminder${d.reminderCount === 1 ? "" : "s"}`);
        if (d.planCount) parts.push(`${d.planCount} plan step${d.planCount === 1 ? "" : "s"}`);
        setToast({
          type: "scheduled",
          title: "Reminders scheduled",
          body: `${parts.join(" + ") || d.count + " alert(s)"} · first at ${d.firstAt}${d.message ? " · " + d.message : ""}`,
        });
      } else if (d.kind === "reminder") {
        setToast({ type: "alert", title: d.title || "⏰ Reminder", body: d.body || d.message });
      } else if (d.kind === "test") {
        setToast({ type: "test", title: d.title, body: d.body });
      } else {
        setToast({
          type: "alert",
          title: d.title || "Plan reminder",
          body: d.body || d.stepText,
          stepIndex: d.stepIndex,
          totalSteps: d.totalSteps,
        });
      }
      setLeaving(false);
      clearTimeout(hideTimer);
      hideTimer = setTimeout(() => {
        setLeaving(true);
        setTimeout(() => setToast(null), 320);
      }, d.kind === "scheduled" ? 6000 : 12000);
    };
    window.addEventListener("plan-reminder", onReminder);
    return () => { window.removeEventListener("plan-reminder", onReminder); clearTimeout(hideTimer); };
  }, []);

  if (!toast) return null;

  return (
    <div className={"reminder-toast" + (leaving ? " out" : "") + (toast.type === "alert" ? " urgent" : "")} role="status">
      <div className="reminder-toast-ico">
        {toast.type === "alert"
          ? <svg viewBox="0 0 24 24" fill="none"><path d="M12 4.5l8.5 14.7H3.5L12 4.5z" stroke="currentColor" strokeWidth="1.6"/><path d="M12 10v4M12 16.8v.2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg>
          : <svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="1.6"/><path d="M12 8v4.5l3 1.8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/></svg>}
      </div>
      <div className="reminder-toast-body">
        <strong>{toast.title}</strong>
        <p>{toast.body}</p>
        {toast.type === "alert" && toast.totalSteps > 0 && (
          <span className="reminder-toast-meta tnum">Step {toast.stepIndex + 1} of {toast.totalSteps}</span>
        )}
      </div>
      <button className="reminder-toast-x" onClick={() => { setLeaving(true); setTimeout(() => setToast(null), 280); }} aria-label="Dismiss">×</button>
    </div>
  );
}

function ReminderSettings() {
  const [s, setS] = rState(() => window.PlanReminders.loadSettings());
  const [perm, setPerm] = rState(() => ("Notification" in window ? Notification.permission : "unsupported"));
  const pending = window.PlanReminders.getPending();

  rEffect(() => window.PlanReminders.onSettings(setS), []);

  const patch = (p) => setS(window.PlanReminders.saveSettings(p));

  const enableNotifications = async () => {
    const r = await window.PlanReminders.requestPermission();
    setPerm(r);
  };

  return (
    <div className="card2 rise" style={{ animationDelay: "50ms" }}>
      <div className="card2-head">
        <span className="sec-k"><i className="sec-tick"></i>Plan Reminders</span>
        {pending.length > 0 && <span className="sec-c tnum">{pending.length} scheduled</span>}
      </div>
      <div className="card2-body" style={{ padding: 0 }}>
        <div className="set-row">
          <div className="set-info">
            <h4>Reminders</h4>
            <p>Schedule timed alerts for “remind me to…” tasks and plan steps. Default interval: 1 minute.</p>
          </div>
          <div className="set-control">
            <button className={"toggle" + (s.enabled ? " on" : "")} onClick={() => patch({ enabled: !s.enabled })} aria-pressed={s.enabled}>
              <span className="toggle-knob"></span>
            </button>
          </div>
        </div>
        <div className="set-row">
          <div className="set-info"><h4>Reminder interval</h4><p>Time between each plan-step alert.</p></div>
          <div className="set-control">
            <div className="seg">
              {[1, 2, 5].map((m) => (
                <button key={m} className={s.intervalMinutes === m ? "on" : ""} onClick={() => patch({ intervalMinutes: m })}>{m} min</button>
              ))}
            </div>
          </div>
        </div>
        <div className="set-row">
          <div className="set-info"><h4>Alert sound</h4><p>Play an urgent double-beep when a reminder fires.</p></div>
          <div className="set-control">
            <button className={"toggle" + (s.sound ? " on" : "")} onClick={() => patch({ sound: !s.sound })} aria-pressed={s.sound}>
              <span className="toggle-knob"></span>
            </button>
          </div>
        </div>
        <div className="set-row">
          <div className="set-info">
            <h4>Desktop notifications</h4>
            <p>Browser popup even when this tab is in the background.</p>
            <span className="reminder-perm">Permission: {perm}</span>
          </div>
          <div className="set-control" style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
            {perm !== "granted" && (
              <button className="btn" onClick={enableNotifications}>Enable notifications</button>
            )}
            <button className={"toggle" + (s.notifications ? " on" : "")} onClick={() => patch({ notifications: !s.notifications })} aria-pressed={s.notifications}>
              <span className="toggle-knob"></span>
            </button>
          </div>
        </div>
        <div className="set-row set-row-actions">
          <button className="btn" onClick={() => window.PlanReminders.testAlert()}>Test sound &amp; notification</button>
          {pending.length > 0 && (
            <button className="btn btn-ghost" onClick={() => window.PlanReminders.cancelAll()}>Cancel scheduled</button>
          )}
        </div>
      </div>
    </div>
  );
}

Object.assign(window, { ReminderToast, ReminderSettings });
