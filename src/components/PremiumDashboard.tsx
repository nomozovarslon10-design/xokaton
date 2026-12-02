import { useEffect, useMemo, useState } from "react";
import { Bot, CloudRain, Droplets, Gauge, Play, ShieldAlert, Wallet } from "lucide-react";
import { Card, StatusPill } from "./Shared";
import { usePreferences } from "../preferences";
import { calculateIrrigationRequirement } from "../irrigationModel";
import type { Field, WeatherSnapshot } from "../types";
import { Input } from "./ui/input";
import { Switch } from "./ui/switch";
import { Button } from "./ui/button";
import { cn } from "@/lib/utils";

type Props = { fields: Field[]; weather: WeatherSnapshot | null };
type SimulationResult = "open" | "closed" | "unavailable";

function readNumber(key: string, fallback: number) {
  const raw = localStorage.getItem(key);
  if (raw === null || raw.trim() === "") return fallback;
  const saved = Number(raw);
  return Number.isFinite(saved) && saved >= 0 ? saved : fallback;
}

export function PremiumDashboard({ fields, weather }: Props) {
  const { language, t } = usePreferences();
  const field = fields[0];
  const [waterPrice, setWaterPrice] = useState(() => readNumber("agronova-water-price", 1000));
  const [threshold, setThreshold] = useState(() => Math.max(20, Math.min(60, readNumber("agronova-autopilot-threshold", 35))));
  const [enabled, setEnabled] = useState(() => localStorage.getItem("agronova-autopilot-demo") === "true");
  const [result, setResult] = useState<SimulationResult | null>(null);
  const [lastRun, setLastRun] = useState("");
  const rainNextThreeDays = weather?.daily.slice(0, 3).reduce((sum, day) => sum + day.precipitation_sum, 0) ?? null;
  const requirement = useMemo(
    () => (field && field.moisture !== null ? calculateIrrigationRequirement({ ...field, moisture: field.moisture }, weather) : null),
    [field, weather],
  );
  const potentialWaterSaved = weather && requirement ? requirement.waterAvoidedM3 : null;
  const potentialMoneySaved = potentialWaterSaved === null ? null : potentialWaterSaved * waterPrice;
  const currencyLocale = language === "uz" ? "uz-UZ" : language === "ru" ? "ru-RU" : "en-US";
  const money =
    potentialMoneySaved === null
      ? "—"
      : new Intl.NumberFormat(currencyLocale, { maximumFractionDigits: 0 }).format(potentialMoneySaved);
  const currencyUnit = language === "uz" ? "so‘m" : "UZS";

  useEffect(() => localStorage.setItem("agronova-water-price", String(waterPrice)), [waterPrice]);
  useEffect(() => localStorage.setItem("agronova-autopilot-threshold", String(threshold)), [threshold]);
  useEffect(() => localStorage.setItem("agronova-autopilot-demo", String(enabled)), [enabled]);

  function runSimulation() {
    if (!field || field.moisture === null || rainNextThreeDays === null) {
      setResult("unavailable");
    } else {
      setResult(field.moisture <= threshold && rainNextThreeDays < 5 ? "open" : "closed");
    }
    setLastRun(new Date().toLocaleTimeString(currencyLocale, { hour: "2-digit", minute: "2-digit" }));
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="space-y-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-lime-500/18 text-lime-800 dark:text-lime-300 border border-lime-500/25">
            <Wallet className="h-4.5 w-4.5" />
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="font-display text-sm font-bold text-foreground">{t("Resource savings")}</h2>
            <p className="text-xs text-muted-foreground">{t("Forecast-based estimate")}</p>
          </div>
          <StatusPill tone="demo">{t("Demo estimate")}</StatusPill>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-background/60 border border-border/60 p-3.5 space-y-1">
            <span className="text-[11px] text-muted-foreground">{t("Potential water avoided")}</span>
            <strong className="block font-display text-xl font-extrabold text-foreground">
              {potentialWaterSaved === null ? "—" : potentialWaterSaved.toFixed(1)}{" "}
              <small className="text-xs font-semibold text-muted-foreground">m³</small>
            </strong>
          </div>
          <div className="rounded-xl bg-background/60 border border-border/60 p-3.5 space-y-1">
            <span className="text-[11px] text-muted-foreground">{t("Potential financial value")}</span>
            <strong className="block font-display text-xl font-extrabold text-foreground">
              {money} <small className="text-xs font-semibold text-muted-foreground">{currencyUnit}</small>
            </strong>
          </div>
        </div>

        <label className="flex items-center justify-between gap-3 text-xs font-medium text-muted-foreground">
          <span>{t("Water price (UZS/m³)")}</span>
          <Input
            type="number"
            min="0"
            step="100"
            className="w-32 h-9 text-xs"
            value={waterPrice}
            onChange={(event) => {
              const value = Number(event.target.value);
              if (Number.isFinite(value) && value >= 0) setWaterPrice(value);
            }}
          />
        </label>

        <p className="text-[11px] text-muted-foreground leading-relaxed">
          {t("Based on estimated effective rain offset and the selected field; not a measured saving. Demo price is editable.")}
        </p>

        {field && field.moistureSource !== "csv" && (
          <div className="flex items-start gap-2 rounded-xl bg-amber-500/12 border border-amber-500/25 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{t("Current soil moisture is simulated or unverified.")}</span>
          </div>
        )}
      </Card>

      <Card className="space-y-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/25">
            <Bot className="h-4.5 w-4.5" />
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="font-display text-sm font-bold text-foreground">{t("AI Autopilot")}</h2>
            <p className="text-xs text-muted-foreground">{t("Rule simulation · no valve connected")}</p>
          </div>
          <StatusPill tone="demo">{t("Simulation")}</StatusPill>
        </div>

        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">{t("Selected field")}</span>
          <strong className="font-semibold text-foreground">{field?.name || t("No field available")}</strong>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="flex items-center gap-2.5 rounded-xl bg-background/60 border border-border/60 p-3">
            <Droplets className="h-4 w-4 text-sky-600 shrink-0" />
            <div>
              <span className="block text-[11px] text-muted-foreground">{t("Soil moisture")}</span>
              <strong className="text-sm font-bold">{field?.moisture == null ? "—" : `${field.moisture}%`}</strong>
            </div>
          </div>
          <div className="flex items-center gap-2.5 rounded-xl bg-background/60 border border-border/60 p-3">
            <CloudRain className="h-4 w-4 text-emerald-600 shrink-0" />
            <div>
              <span className="block text-[11px] text-muted-foreground">{t("Rain forecast (3 days)")}</span>
              <strong className="text-sm font-bold">{rainNextThreeDays === null ? "—" : `${rainNextThreeDays.toFixed(1)} mm`}</strong>
            </div>
          </div>
        </div>

        <label className="block space-y-2">
          <span className="flex items-center justify-between text-xs text-muted-foreground">
            <span>{t("Moisture trigger")}</span>
            <strong className="text-emerald-700 dark:text-emerald-300">{threshold}%</strong>
          </span>
          <input
            type="range"
            min="20"
            max="60"
            step="5"
            value={threshold}
            onChange={(event) => setThreshold(Number(event.target.value))}
            className="w-full accent-emerald-600 cursor-pointer"
          />
        </label>

        <div className="flex items-center gap-3 pt-3 border-t border-border/60">
          <Switch
            checked={enabled}
            aria-label={t("Enable demo autopilot")}
            onCheckedChange={(val) => {
              setEnabled(val);
              setResult(null);
            }}
          />
          <span className="flex-1 text-xs font-medium text-muted-foreground">
            {enabled ? t("Demo autopilot enabled") : t("Demo autopilot paused")}
          </span>
          <Button type="button" variant="outline" size="sm" disabled={!enabled} onClick={runSimulation}>
            <Play className="h-3.5 w-3.5" />
            {t("Run simulation")}
          </Button>
        </div>

        {result && (
          <div
            className={cn(
              "rounded-xl px-3.5 py-2.5 text-xs flex flex-wrap items-center gap-2",
              result === "open"
                ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                : result === "closed"
                  ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
                  : "bg-muted text-muted-foreground",
            )}
          >
            <Gauge className="h-4 w-4 shrink-0" />
            <span>
              {t(
                result === "open"
                  ? "Simulation would request valve opening."
                  : result === "closed"
                    ? "Simulation would keep the valve closed."
                    : "A field, moisture value, and weather forecast are required.",
              )}
            </span>
            {lastRun && (
              <small className="w-full pl-6 text-[11px] opacity-80">
                {t("Last simulated")}: {lastRun}
              </small>
            )}
          </div>
        )}

        <p className="text-[11px] text-muted-foreground leading-relaxed">
          {t("This is a demo rule, not AI control. No command is sent to hardware; real automation requires connected sensors, valve hardware, and safety validation.")}
        </p>
      </Card>
    </div>
  );
}
