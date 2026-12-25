import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { api } from "../api";

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [settings, setSettings] = useState({
    theme: "dark",
    voiceEnabled: true,
    speechRate: 1,
    englishLevel: "intermediate",
    liveCorrections: true,
    database: "json",
    groqConfigured: false,
  });
  const [health, setHealth] = useState(null);
  const [toast, setToast] = useState("");
  const [loadingSettings, setLoadingSettings] = useState(true);

  useEffect(() => {
    Promise.all([api.getSettings(), api.health()])
      .then(([nextSettings, nextHealth]) => {
        setSettings((current) => ({ ...current, ...nextSettings }));
        setHealth(nextHealth);
      })
      .catch((error) => setToast(error.message))
      .finally(() => setLoadingSettings(false));
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme || "dark";
  }, [settings.theme]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(""), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  const value = useMemo(
    () => ({
      settings,
      setSettings,
      health,
      toast,
      setToast,
      loadingSettings,
      async updateSettings(patch) {
        const next = await api.saveSettings({ ...settings, ...patch });
        setSettings((current) => ({ ...current, ...next }));
        return next;
      },
    }),
    [settings, health, toast, loadingSettings]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  return useContext(AppContext);
}
