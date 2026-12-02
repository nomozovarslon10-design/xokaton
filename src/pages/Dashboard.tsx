import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  CloudRain,
  CloudSun,
  Droplets,
  Leaf,
  MapPin,
  Radio,
  Sun,
  Wind,
} from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useFarmData } from "../components/DataStore";
import { Card, CardHeader, DemoNotice, MetricCard, PageLoader, PageTitle, StatusPill } from "../components/Shared";
import { PremiumDashboard } from "../components/PremiumDashboard";
import { fetchWeather, weatherCodeLabel } from "../weather";
import type { WeatherSnapshot } from "../types";
import { Button } from "../components/ui/button";
import { usePreferences } from "../preferences";
import { cn } from "@/lib/utils";

export function Dashboard() {
  const { t } = usePreferences();
  const { fields, devices, observations, loading, error } = useFarmData();
  const [weather, setWeather] = useState<WeatherSnapshot | null>(null);
  const [weatherError, setWeatherError] = useState("");
  const onlineDevices = devices.filter((device) => device.status === "online" && device.dataMode !== "simulated").length;
  const measuredFields = fields.filter((field) => field.moisture !== null && field.moistureSource === "csv");
  const avgMoisture = measuredFields.length
    ? Math.round(measuredFields.reduce((sum, field) => sum + (field.moisture || 0), 0) / measuredFields.length)
    : null;
  const hasImportedMoisture = measuredFields.length > 0;
  const moistureTrend = observations
    .filter((record) => record.soilMoisture != null)
    .slice(0, 20)
    .reverse()
    .map((record) => ({
      day: new Date(record.observedAt).toLocaleString("en", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }),
      value: record.soilMoisture,
    }));
  const cropCount = new Set(fields.map((field) => field.crop)).size;
  const area = fields.reduce((sum, field) => sum + field.area, 0);

  useEffect(() => {
    if (!fields.length) return;
    const controller = new AbortController();
    fetchWeather(fields[0].lat, fields[0].lon, controller.signal)
      .then(setWeather)
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setWeatherError(reason instanceof Error ? reason.message : "Weather is unavailable.");
      });
    return () => controller.abort();
  }, [fields]);

  if (loading) return <PageLoader label="Preparing your farm overview…" />;
  if (error) {
    return (
      <Card className="p-8 text-center space-y-3">
        <strong className="text-base font-bold text-destructive">Farm data couldn’t load</strong>
        <p className="text-xs text-muted-foreground">{error}</p>
        <Button variant="outline" asChild>
          <Link to="/app/settings">Check your connection</Link>
        </Button>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      <PageTitle
        eyebrow={new Date().toLocaleDateString("en", { weekday: "long", month: "long", day: "numeric" }).toUpperCase()}
        title="Farm overview"
        description="Your field profiles, live weather source and readings actually supplied."
        action={
          <Button variant="outline" asChild>
            <Link to="/app/fields">
              <MapPin className="h-4 w-4" /> {t("View all fields")}
            </Link>
          </Button>
        }
      />

      <DemoNotice>
        Weather comes from Open-Meteo at your saved field coordinates. Soil readings are shown only when imported or connected; no synthetic measurements are added to this workspace.
      </DemoNotice>

      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Registered fields"
          value={String(fields.length).padStart(2, "0")}
          unit="fields"
          icon={<MapPin className="h-4.5 w-4.5" />}
          delta="Across your workspace"
        />
        <MetricCard
          label="Cultivated area"
          value={area.toFixed(1)}
          unit="ha"
          icon={<Leaf className="h-4.5 w-4.5" />}
          delta={`${cropCount} crop types`}
          tone="lime"
        />
        <MetricCard
          label="Measured soil moisture"
          value={avgMoisture === null ? "—" : avgMoisture}
          unit={avgMoisture === null ? "" : "%"}
          icon={<Droplets className="h-4.5 w-4.5" />}
          delta={hasImportedMoisture ? "CSV observations" : "No field measurement yet"}
          tone="blue"
        />
        <MetricCard
          label="Physical sensors online"
          value={onlineDevices}
          unit="devices"
          icon={<Radio className="h-4.5 w-4.5" />}
          delta="No hardware connected"
          tone="amber"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-7 flex flex-col justify-between">
          <div>
            <CardHeader
              title="Soil moisture trend"
              subtitle="Imported measurements only · no synthetic history"
              action={
                <Link className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline" to="/app/analytics">
                  View analytics <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              }
            />
            <div className="flex flex-wrap items-center gap-3 mb-4">
              <strong className="font-display text-3xl font-extrabold">{avgMoisture === null ? "—" : `${avgMoisture}%`}</strong>
              <span className="text-xs text-muted-foreground">{hasImportedMoisture ? "CSV-measured average" : "No readings uploaded"}</span>
              <StatusPill tone={hasImportedMoisture ? "green" : "neutral"}>{hasImportedMoisture ? "Measured" : "Awaiting data"}</StatusPill>
            </div>
          </div>

          {moistureTrend.length ? (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={moistureTrend} margin={{ top: 10, right: 6, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="moistureArea" x1="0" x2="0" y1="0" y2="1">
                      <stop offset="0%" stopColor="#2f7452" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#2f7452" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="rgba(128,150,136,0.18)" strokeDasharray="3 5" vertical={false} />
                  <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "#7a897e" }} dy={9} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "#7a897e" }} tickFormatter={(value) => `${value}%`} />
                  <Tooltip
                    formatter={(value) => [`${value}%`, "Measured moisture"]}
                    contentStyle={{ borderRadius: 12, border: "1px solid rgba(47,116,82,0.2)" }}
                  />
                  <Area
                    type="monotone"
                    dataKey="value"
                    stroke="#367858"
                    strokeWidth={2.5}
                    fill="url(#moistureArea)"
                    activeDot={{ r: 5, fill: "#367858", stroke: "white", strokeWidth: 3 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-border bg-background/40 p-8 text-center text-xs text-muted-foreground">
              No moisture history yet. Import measured readings from Live monitoring.
            </div>
          )}

          {moistureTrend.length > 0 && (
            <div className="flex items-center justify-between text-[11px] text-muted-foreground mt-3 pt-3 border-t border-border/50">
              <span className="inline-flex items-center gap-1.5">
                <i className="h-2 w-2 rounded-full bg-emerald-600" /> Imported measurements
              </span>
              <span>Source: CSV</span>
            </div>
          )}
        </Card>

        <Card className="lg:col-span-5 flex flex-col justify-between bg-gradient-to-br from-emerald-950/90 via-emerald-900/85 to-teal-950/90 text-white border-emerald-400/20">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-200/75">FIELD WEATHER</div>
              <h2 className="font-display text-lg font-bold mt-1">{fields[0]?.name || "Your first field"}</h2>
            </div>
            <Link
              to="/app/weather"
              className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 transition-colors"
              aria-label="View weather details"
            >
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>

          {weather ? (
            <div className="space-y-4 my-4">
              <div className="flex items-center justify-between">
                <div className="font-display text-5xl font-extrabold tracking-tight">
                  {Math.round(weather.current.temperature_2m)}
                  <sup className="text-2xl">°</sup>
                </div>
                <div className="flex flex-col items-end gap-1 text-right">
                  {weather.current.weather_code >= 51 ? (
                    <CloudRain className="h-8 w-8 text-sky-300" />
                  ) : weather.current.weather_code >= 3 ? (
                    <CloudSun className="h-8 w-8 text-lime-200" />
                  ) : (
                    <Sun className="h-8 w-8 text-amber-300" />
                  )}
                  <span className="text-xs text-emerald-100/85">{weatherCodeLabel(weather.current.weather_code)}</span>
                </div>
              </div>

              <div className="flex items-center gap-4 text-xs text-emerald-100/80">
                <span className="inline-flex items-center gap-1.5">
                  <Droplets className="h-3.5 w-3.5 text-sky-300" />
                  {weather.current.relative_humidity_2m}% humidity
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Wind className="h-3.5 w-3.5 text-lime-200" />
                  {Math.round(weather.current.wind_speed_10m)} km/h wind
                </span>
              </div>

              <div className="rounded-xl bg-white/10 px-3 py-2 text-xs flex items-center gap-2 text-emerald-50">
                <CloudRain className="h-4 w-4 text-sky-300" />
                <span>{Math.round(weather.daily[0]?.precipitation_probability_max || 0)}% chance of rain today</span>
              </div>

              <div className="grid grid-cols-4 gap-2">
                {weather.daily.slice(0, 4).map((day, index) => (
                  <div key={day.time} className="rounded-xl bg-white/10 p-2 text-center space-y-1">
                    <span className="block text-[10px] text-emerald-100/75">
                      {index === 0 ? "Today" : new Date(`${day.time}T12:00:00`).toLocaleDateString("en", { weekday: "short" })}
                    </span>
                    <Sun className="h-3.5 w-3.5 mx-auto text-amber-300" />
                    <strong className="block text-xs font-bold">{Math.round(day.temperature_2m_max)}°</strong>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="py-10 text-center space-y-2 text-xs text-emerald-100/80">
              {weatherError ? (
                <>
                  <CloudRain className="h-5 w-5 mx-auto" />
                  <p className="font-semibold">Live forecast unavailable</p>
                  <small>{weatherError}</small>
                </>
              ) : (
                <p>Fetching field forecast…</p>
              )}
            </div>
          )}

          <div className="text-[11px] text-emerald-200/70 pt-3 border-t border-white/10">
            Live forecast via Open-Meteo · 7 days
          </div>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="space-y-4">
          <CardHeader
            title="Field overview"
            subtitle="Current soil conditions"
            action={
              <Link className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline" to="/app/fields">
                {t("Open map")} <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <div className="space-y-2.5">
            {fields.slice(0, 3).map((field) => (
              <div
                key={field.id}
                className="flex items-center gap-3 rounded-xl bg-background/60 border border-border/60 p-3"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 shrink-0">
                  <Leaf className="h-4 w-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <strong className="block text-xs font-bold truncate">{field.name}</strong>
                  <span className="text-[11px] text-muted-foreground">
                    {field.crop} · {field.area} ha
                  </span>
                </div>
                <div className="w-20 text-right space-y-1">
                  <strong className="block text-xs font-bold">{field.moisture === null ? "—" : `${field.moisture}%`}</strong>
                  {field.moisture !== null && (
                    <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                      <div
                        className={cn("h-full rounded-full", field.moisture < 50 ? "bg-amber-500" : "bg-emerald-600")}
                        style={{ width: `${field.moisture}%` }}
                      />
                    </div>
                  )}
                </div>
                <StatusPill tone={field.moistureSource === "csv" ? "blue" : field.moistureSource === "simulated" ? "demo" : "neutral"}>
                  {field.moistureSource === "csv" ? "CSV reading" : field.moistureSource === "simulated" ? "Simulated" : "No reading"}
                </StatusPill>
              </div>
            ))}
            {!fields.length && (
              <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                No fields yet.{" "}
                <Link to="/app/fields" className="text-primary font-semibold hover:underline">
                  Add the first one
                </Link>
              </div>
            )}
          </div>
          <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-2 border-t border-border/50">
            <span>Only imported or verified sensor readings appear here.</span>
            <Link to="/app/monitoring" className="text-primary font-semibold hover:underline">
              See readings
            </Link>
          </div>
        </Card>

        <Card className="space-y-4">
          <CardHeader
            title="Workspace data sources"
            subtitle="Verified details and demo-only values"
            action={
              <Link className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline" to="/app/settings">
                {t("Integrations")} <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <div className="space-y-2.5">
            <div className="flex items-center gap-3 rounded-xl bg-background/60 border border-border/60 p-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 shrink-0">
                <MapPin className="h-4 w-4" />
              </span>
              <div className="flex-1 min-w-0">
                <strong className="block text-xs font-bold">Farm profile</strong>
                <span className="text-[11px] text-muted-foreground">
                  {fields.length} fields · {area.toFixed(1)} ha · details you provided
                </span>
              </div>
              <StatusPill tone="green">Saved</StatusPill>
            </div>

            <div className="flex items-center gap-3 rounded-xl bg-background/60 border border-border/60 p-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-500/15 text-sky-700 dark:text-sky-300 shrink-0">
                <CloudSun className="h-4 w-4" />
              </span>
              <div className="flex-1 min-w-0">
                <strong className="block text-xs font-bold">Weather forecast</strong>
                <span className="text-[11px] text-muted-foreground">Open-Meteo · live lookup by saved coordinates</span>
              </div>
              <StatusPill tone="blue">Live API</StatusPill>
            </div>

            <div className="flex items-center gap-3 rounded-xl bg-background/60 border border-border/60 p-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 shrink-0">
                <Radio className="h-4 w-4" />
              </span>
              <div className="flex-1 min-w-0">
                <strong className="block text-xs font-bold">Sensor readings</strong>
                <span className="text-[11px] text-muted-foreground">No physical sensors connected · demo values only</span>
              </div>
              <StatusPill tone="amber">Simulated</StatusPill>
            </div>
          </div>
          <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground pt-2 border-t border-border/50">
            <span className="inline-flex items-center gap-1.5">
              <Radio className="h-3.5 w-3.5" /> Historical sensor uptime requires real device or meter data.
            </span>
            <Link to="/app/monitoring" className="text-primary font-semibold hover:underline shrink-0">
              Details
            </Link>
          </div>
        </Card>
      </div>

      <PremiumDashboard fields={fields} weather={weather} />
    </div>
  );
}
