/* preferences.jsx — persisted UI preferences (theme, accent, density) */
const PREFS_KEY = "agent_ui_prefs_v1";
const PREFS_DEFAULTS = { theme: "Light", accent: "#9d8fe8", density: "Balanced" };

function usePreferences() {
  const [prefs, setPrefsState] = React.useState(() => {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      return { ...PREFS_DEFAULTS, ...(raw ? JSON.parse(raw) : {}) };
    } catch {
      return { ...PREFS_DEFAULTS };
    }
  });

  const setPref = React.useCallback((key, value) => {
    setPrefsState((prev) => {
      const next = { ...prev, [key]: value };
      localStorage.setItem(PREFS_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  return [prefs, setPref];
}

Object.assign(window, { usePreferences, PREFS_DEFAULTS });
