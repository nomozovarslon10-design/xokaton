import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { translations, type Language } from "./i18n/translations";

export type { Language };
export type Theme = "light" | "dark";

function readPreference<T extends string>(key: string, values: readonly T[], fallback: T): T {
  const saved = localStorage.getItem(key);
  return values.find((value) => value === saved) ?? fallback;
}

type PreferencesContextValue = {
  language: Language;
  setLanguage: (language: Language) => void;
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  t: (text: string) => string;
};

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>(() => readPreference("agronova-language", ["uz", "en", "ru"], "en"));
  // Day theme ("light") is the default primary theme
  const [theme, setTheme] = useState<Theme>(() => readPreference("agronova-theme", ["light", "dark"], "light"));

  useEffect(() => {
    localStorage.setItem("agronova-language", language);
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    localStorage.setItem("agronova-theme", theme);
    document.documentElement.dataset.theme = theme;
    document.documentElement.classList.toggle("dark", theme === "dark");
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute("content", theme === "dark" ? "#08120e" : "#f3f7f2");
    }
  }, [theme]);

  const value = useMemo<PreferencesContextValue>(
    () => ({
      language,
      setLanguage,
      theme,
      setTheme,
      toggleTheme: () => setTheme((prev) => (prev === "light" ? "dark" : "light")),
      t: (text) => translations[language][text] ?? text,
    }),
    [language, theme],
  );

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences() {
  const context = useContext(PreferencesContext);
  if (!context) throw new Error("usePreferences must be used within PreferencesProvider");
  return context;
}
