import { Globe, Moon, Sprout, Sun } from "lucide-react";
import { Link } from "react-router-dom";
import { usePreferences, type Language } from "@/preferences";
import { cn } from "@/lib/utils";

export function BrandLockup({ to = "/", compact = false }: { to?: string; compact?: boolean }) {
  return (
    <Link to={to} className="inline-flex items-center gap-2.5 group" aria-label="AgroNova home">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-emerald-800 text-white shadow-[0_6px_16px_-4px_rgba(31,107,71,0.55)] ring-1 ring-white/30 transition-transform duration-200 group-hover:scale-105">
        <Sprout className="h-4.5 w-4.5" strokeWidth={2.2} />
      </span>
      {!compact && (
        <span className="font-display text-lg font-extrabold tracking-tight text-foreground">
          agronova<span className="ml-0.5 align-top text-[10px] font-bold tracking-wider text-emerald-600 dark:text-emerald-400">AI</span>
        </span>
      )}
    </Link>
  );
}

export function ThemeSwitchPill({ className }: { className?: string }) {
  const { theme, setTheme, t } = usePreferences();
  return (
    <div
      className={cn(
        "liquid-glass-subtle inline-flex items-center rounded-full p-0.5 gap-0.5",
        className,
      )}
      role="group"
      aria-label={t("Appearance")}
    >
      <button
        type="button"
        onClick={() => setTheme("light")}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all cursor-pointer",
          theme === "light"
            ? "bg-white text-emerald-950 shadow-sm"
            : "text-muted-foreground hover:text-foreground",
        )}
        title={t("Day")}
      >
        <Sun className="h-3.5 w-3.5 text-amber-500" />
        <span className="hidden sm:inline">{t("Day")}</span>
      </button>
      <button
        type="button"
        onClick={() => setTheme("dark")}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all cursor-pointer",
          theme === "dark"
            ? "bg-emerald-900/90 text-emerald-50 shadow-sm ring-1 ring-emerald-400/25"
            : "text-muted-foreground hover:text-foreground",
        )}
        title={t("Night")}
      >
        <Moon className="h-3.5 w-3.5 text-sky-400" />
        <span className="hidden sm:inline">{t("Night")}</span>
      </button>
    </div>
  );
}

export function LanguagePill({ className }: { className?: string }) {
  const { language, setLanguage } = usePreferences();
  const langs: { code: Language; label: string }[] = [
    { code: "uz", label: "UZ" },
    { code: "en", label: "EN" },
    { code: "ru", label: "RU" },
  ];
  return (
    <div
      className={cn("liquid-glass-subtle inline-flex items-center rounded-full p-0.5 gap-0.5", className)}
      role="group"
      aria-label="Language"
    >
      <Globe className="h-3.5 w-3.5 text-muted-foreground ml-1.5 mr-0.5 hidden sm:block" />
      {langs.map((item) => (
        <button
          key={item.code}
          type="button"
          onClick={() => setLanguage(item.code)}
          className={cn(
            "rounded-full px-2 py-1 text-[11px] font-bold transition-all cursor-pointer",
            language === item.code
              ? "bg-primary text-primary-foreground shadow-xs"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
