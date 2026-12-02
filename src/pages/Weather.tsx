import { useEffect, useMemo, useState } from "react";
import { AlertCircle, CloudRain, Droplets, Info, MapPin, RefreshCw, Sun, Wind } from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Link } from "react-router-dom";
import { useFarmData } from "../components/DataStore";
import { Button, Card, CardHeader, DemoNotice, PageLoader, PageTitle, StatusPill } from "../components/Shared";
import { fetchWeather, weatherCodeLabel } from "../weather";
import type { WeatherSnapshot } from "../types";
import { SelectInput } from "../components/ui/input";
import { cn } from "@/lib/utils";

export function Weather() {
  const { fields } = useFarmData();
  const [fieldId, setFieldId] = useState(fields[0]?.id || "");
  const field = fields.find((item) => item.id === fieldId) || fields[0];
  const [weather, setWeather] = useState<WeatherSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!field) {
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setError("");
    fetchWeather(field.lat, field.lon, controller.signal)
      .then(setWeather)
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "The forecast could not be loaded.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [field?.id, field?.lat, field?.lon]);

  const chartData = useMemo(
    () =>
      weather?.daily.map((day) => ({
        day: new Date(`${day.time}T12:00:00`).toLocaleDateString("en", { weekday: "short" }),
        high: day.temperature_2m_max,
        low: day.temperature_2m_min,
        rain: day.precipitation_sum,
      })) || [],
    [weather],
  );
  const rainDays = weather?.daily.filter((day) => day.precipitation_probability_max >= 40) || [];
  const soilMoistureLayers = weather
    ? [
        { depth: "0–1 cm", value: weather.current.soil_moisture_0_to_1cm },
        { depth: "1–3 cm", value: weather.current.soil_moisture_1_to_3cm },
        { depth: "3–9 cm", value: weather.current.soil_moisture_3_to_9cm },
        { depth: "9–27 cm", value: weather.current.soil_moisture_9_to_27cm },
        { depth: "27–81 cm", value: weather.current.soil_moisture_27_to_81cm },
      ]
    : [];
  const soilTemperatureLayers = weather
    ? [
        { depth: "Surface", value: weather.current.soil_temperature_0cm },
        { depth: "6 cm", value: weather.current.soil_temperature_6cm },
        { depth: "18 cm", value: weather.current.soil_temperature_18cm },
        { depth: "54 cm", value: weather.current.soil_temperature_54cm },
      ]
    : [];

  return (
    <div className="space-y-5">
      <PageTitle
        eyebrow="FIELD CONDITIONS"
        title="Weather outlook"
        description="Live regional weather and model-based soil estimates for the selected field coordinates."
        action={
          <Button
            variant="outline"
            onClick={() => {
              if (field) {
                setLoading(true);
                setError("");
                fetchWeather(field.lat, field.lon)
                  .then(setWeather)
                  .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Forecast unavailable."))
                  .finally(() => setLoading(false));
              }
            }}
            disabled={!field || loading}
          >
            <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} /> Refresh forecast
          </Button>
        }
      />

      <DemoNotice>
        Open-Meteo provides current weather and soil-model estimates (internet required). These are regional grid outputs, not measurements from your parcel or a physical sensor.
      </DemoNotice>

      {!fields.length ? (
        <Card className="p-8 text-center space-y-3">
          <MapPin className="h-6 w-6 mx-auto text-emerald-600" />
          <h2 className="font-display text-lg font-bold">Add a field to see local weather</h2>
          <p className="text-xs text-muted-foreground">Forecasts use the coordinates saved with each field.</p>
          <Button asChild>
            <Link to="/app/fields">Add a field</Link>
          </Button>
        </Card>
      ) : (
        <>
          <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">FORECAST LOCATION</span>
              <strong className="flex items-center gap-1.5 text-sm font-bold">
                <MapPin className="h-4 w-4 text-emerald-600" /> {field?.name} · {field?.lat.toFixed(5)}, {field?.lon.toFixed(5)}
              </strong>
              <small className="block text-xs text-muted-foreground">
                {field?.locationSource === "map-pinned"
                  ? "Map pin selected · Open-Meteo grid forecast"
                  : "Approximate coordinates · edit field and click its exact point on the map"}
              </small>
            </div>
            <SelectInput className="sm:w-56" value={field?.id} onChange={(event) => setFieldId(event.target.value)} aria-label="Select forecast field">
              {fields.map((item) => (
                <option value={item.id} key={item.id}>
                  {item.name}
                </option>
              ))}
            </SelectInput>
          </Card>

          {error && (
            <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 flex items-center justify-between gap-3 text-xs text-rose-700 dark:text-rose-300">
              <span className="inline-flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>
                  <strong>Forecast unavailable.</strong> {error}
                </span>
              </span>
              <Button
                variant="outline"
                onClick={() => {
                  if (field) {
                    setLoading(true);
                    setError("");
                    fetchWeather(field.lat, field.lon)
                      .then(setWeather)
                      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Forecast unavailable."))
                      .finally(() => setLoading(false));
                  }
                }}
              >
                Retry
              </Button>
            </div>
          )}

          {loading && !weather ? (
            <PageLoader label="Loading the latest field forecast…" />
          ) : (
            weather && (
              <>
                <Card className="bg-gradient-to-br from-emerald-950/90 via-emerald-900/85 to-teal-950/90 text-white border-emerald-400/20">
                  <div className="grid gap-6 md:grid-cols-12 items-center">
                    <div className="md:col-span-7 space-y-2">
                      <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-200/80">
                        CURRENT CONDITIONS · {field?.name.toUpperCase()}
                      </span>
                      <div className="flex items-center gap-4">
                        <span className="font-display text-6xl font-extrabold tracking-tight">
                          {Math.round(weather.current.temperature_2m)}°
                        </span>
                        {weather.current.weather_code >= 3 ? (
                          <CloudRain className="h-10 w-10 text-sky-300" />
                        ) : (
                          <Sun className="h-10 w-10 text-amber-300" />
                        )}
                      </div>
                      <p className="text-xs text-emerald-100/85">
                        {weatherCodeLabel(weather.current.weather_code)} · Model time {weather.current.time.replace("T", " ")} ({weather.timezone})
                      </p>
                    </div>
                    <div className="md:col-span-5 grid grid-cols-3 gap-2.5">
                      <div className="rounded-2xl bg-white/10 p-3.5 text-center">
                        <Droplets className="h-4 w-4 text-sky-300 mx-auto mb-1" />
                        <span className="block text-[10px] text-emerald-100/75">HUMIDITY</span>
                        <strong className="font-display text-lg font-extrabold">{weather.current.relative_humidity_2m}%</strong>
                      </div>
                      <div className="rounded-2xl bg-white/10 p-3.5 text-center">
                        <CloudRain className="h-4 w-4 text-sky-300 mx-auto mb-1" />
                        <span className="block text-[10px] text-emerald-100/75">RAIN TODAY</span>
                        <strong className="font-display text-lg font-extrabold">{weather.current.precipitation} mm</strong>
                      </div>
                      <div className="rounded-2xl bg-white/10 p-3.5 text-center">
                        <Wind className="h-4 w-4 text-lime-200 mx-auto mb-1" />
                        <span className="block text-[10px] text-emerald-100/75">WIND</span>
                        <strong className="font-display text-lg font-extrabold">{Math.round(weather.current.wind_speed_10m)} km/h</strong>
                      </div>
                    </div>
                  </div>
                </Card>

                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
                  {weather.daily.map((day, index) => (
                    <Card key={day.time} className={cn("p-3.5 text-center space-y-1.5", index === 0 && "ring-1 ring-emerald-500/40")}>
                      <span className="block text-xs font-bold text-muted-foreground">
                        {index === 0 ? "Today" : new Date(`${day.time}T12:00:00`).toLocaleDateString("en", { weekday: "short" })}
                      </span>
                      <Sun className="h-5 w-5 mx-auto text-amber-500" />
                      <strong className="block font-display text-sm font-extrabold">
                        {Math.round(day.temperature_2m_max)}°{" "}
                        <small className="font-normal text-muted-foreground">{Math.round(day.temperature_2m_min)}°</small>
                      </strong>
                      <div className="inline-flex items-center gap-1 text-[11px] text-sky-700 dark:text-sky-300 font-semibold">
                        <CloudRain className="h-3 w-3" /> {day.precipitation_probability_max}%
                      </div>
                      <small className="block text-[10px] text-muted-foreground truncate">{weatherCodeLabel(day.weather_code)}</small>
                    </Card>
                  ))}
                </div>

                <Card className="space-y-4">
                  <CardHeader
                    title="Modeled soil conditions"
                    subtitle="Open-Meteo grid estimates · volumetric water content"
                    action={<StatusPill tone="blue">Not sensor data</StatusPill>}
                  />
                  <div className="grid gap-6 md:grid-cols-2">
                    <div className="space-y-2.5">
                      <strong className="text-xs font-bold">Soil moisture by depth</strong>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {soilMoistureLayers.map((layer) => (
                          <div key={layer.depth} className="rounded-xl bg-background/60 border border-border/60 p-3">
                            <span className="block text-[10px] text-muted-foreground">{layer.depth}</span>
                            <strong className="font-display text-base font-extrabold">
                              {typeof layer.value === "number" ? (layer.value * 100).toFixed(1) : "—"}{" "}
                              <small className="text-[10px] font-normal text-muted-foreground">
                                {typeof layer.value === "number" ? "% vol." : ""}
                              </small>
                            </strong>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-2.5">
                      <strong className="text-xs font-bold">Soil temperature by depth</strong>
                      <div className="grid grid-cols-2 gap-2">
                        {soilTemperatureLayers.map((layer) => (
                          <div key={layer.depth} className="rounded-xl bg-background/60 border border-border/60 p-3">
                            <span className="block text-[10px] text-muted-foreground">{layer.depth}</span>
                            <strong className="font-display text-base font-extrabold">
                              {typeof layer.value === "number" ? layer.value.toFixed(1) : "—"}{" "}
                              <small className="text-[10px] font-normal text-muted-foreground">
                                {typeof layer.value === "number" ? "°C" : ""}
                              </small>
                            </strong>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="text-[11px] text-muted-foreground pt-2 border-t border-border/50">
                    Model grid point: {weather.latitude.toFixed(5)}, {weather.longitude.toFixed(5)} · approx. {Math.round(weather.elevation)} m elevation.
                  </div>
                </Card>

                <div className="grid gap-4 lg:grid-cols-12">
                  <Card className="lg:col-span-7 space-y-3">
                    <CardHeader
                      title="7-day temperature"
                      subtitle="Forecast high and low temperatures · °C"
                      action={<StatusPill tone="blue">Open-Meteo</StatusPill>}
                    />
                    <div className="h-56">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={chartData} margin={{ left: -20, right: 8, top: 12, bottom: 0 }}>
                          <defs>
                            <linearGradient id="high-temp" x1="0" x2="0" y1="0" y2="1">
                              <stop offset="0%" stopColor="#e2a35c" stopOpacity=".28" />
                              <stop offset="100%" stopColor="#e2a35c" stopOpacity="0" />
                            </linearGradient>
                            <linearGradient id="low-temp" x1="0" x2="0" y1="0" y2="1">
                              <stop offset="0%" stopColor="#78a8c6" stopOpacity=".24" />
                              <stop offset="100%" stopColor="#78a8c6" stopOpacity="0" />
                            </linearGradient>
                          </defs>
                          <CartesianGrid stroke="rgba(128,150,136,0.18)" strokeDasharray="3 5" vertical={false} />
                          <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "#858c83" }} dy={8} />
                          <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "#858c83" }} tickFormatter={(value) => `${value}°`} />
                          <Tooltip formatter={(value, name) => [`${value}°C`, name === "high" ? "High" : "Low"]} contentStyle={{ borderRadius: 10 }} />
                          <Area dataKey="high" name="High" type="monotone" stroke="#dc9850" fill="url(#high-temp)" strokeWidth={2} />
                          <Area dataKey="low" name="Low" type="monotone" stroke="#74a0bc" fill="url(#low-temp)" strokeWidth={2} />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </Card>

                  <Card className="lg:col-span-5 space-y-4">
                    <CardHeader title="Rain & field decisions" subtitle="Upcoming forecast signals" />
                    <div className="flex items-center gap-3 rounded-xl bg-sky-500/10 border border-sky-500/20 p-3.5">
                      <CloudRain className="h-5 w-5 text-sky-600 shrink-0" />
                      <div>
                        <strong className="block text-xs font-bold">
                          {rainDays.length ? `${rainDays.length} rain signal${rainDays.length > 1 ? "s" : ""} this week` : "Low rain probability this week"}
                        </strong>
                        <span className="text-[11px] text-muted-foreground">Check forecast before scheduling irrigation.</span>
                      </div>
                    </div>
                    <div className="space-y-2">
                      {rainDays.length ? (
                        rainDays.slice(0, 4).map((day) => (
                          <div key={day.time} className="flex items-center justify-between text-xs rounded-xl bg-background/60 border border-border/50 px-3 py-2">
                            <span className="font-medium">{new Date(`${day.time}T12:00:00`).toLocaleDateString("en", { weekday: "long" })}</span>
                            <span className="inline-flex items-center gap-1.5 font-bold text-sky-700 dark:text-sky-300">
                              <CloudRain className="h-3.5 w-3.5" /> {day.precipitation_probability_max}% · {day.precipitation_sum.toFixed(1)} mm
                            </span>
                          </div>
                        ))
                      ) : (
                        <div className="flex items-center gap-2 text-xs text-muted-foreground p-3 rounded-xl bg-muted/40">
                          <Sun className="h-4 w-4 text-amber-500" /> No higher-probability rain days in the current forecast.
                        </div>
                      )}
                    </div>
                    <div className="flex items-start gap-2 text-[11px] text-muted-foreground pt-1">
                      <Info className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                      <span>Forecasts are not guarantees. Confirm field conditions before changing irrigation plans.</span>
                    </div>
                  </Card>
                </div>
              </>
            )
          )}
        </>
      )}
    </div>
  );
}
