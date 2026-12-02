import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, ArrowRight, Check, Clock3, Droplets, Info, Plus, ShieldAlert, Sparkles, Waves } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useFarmData } from "../components/DataStore";
import { Button, Card, CardHeader, DemoNotice, Modal, PageTitle, StatusPill } from "../components/Shared";
import { useToast } from "../components/Toast";
import { fetchWeather } from "../weather";
import { calculateIrrigationRequirement } from "../irrigationModel";
import type { Field, WeatherSnapshot } from "../types";
import { SelectInput } from "../components/ui/input";
import { cn } from "@/lib/utils";

export function Irrigation() {
  const { fields, irrigation, addIrrigation } = useFarmData();
  const [selectedId, setSelectedId] = useState(fields[0]?.id || "");
  const [weather, setWeather] = useState<WeatherSnapshot | null>(null);
  const [weatherError, setWeatherError] = useState("");
  const [controlOpen, setControlOpen] = useState(false);
  const notify = useToast();

  const field = fields.find((item) => item.id === selectedId) || fields[0];
  const measuredField = field && field.moisture !== null && field.moistureSource === "csv" ? { ...field, moisture: field.moisture } : null;
  const requirement = useMemo(() => (measuredField ? calculateIrrigationRequirement(measuredField, weather) : null), [measuredField, weather]);
  const recordedWater = irrigation
    .filter((record) => record.water > 0)
    .slice(0, 7)
    .reverse()
    .map((record) => ({
      day: new Date(record.date).toLocaleDateString("en", { month: "short", day: "numeric" }),
      amount: record.water,
    }));

  useEffect(() => {
    if (!field) return;
    const controller = new AbortController();
    setWeatherError("");
    fetchWeather(field.lat, field.lon, controller.signal)
      .then(setWeather)
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setWeatherError(reason instanceof Error ? reason.message : "Forecast unavailable.");
      });
    return () => controller.abort();
  }, [field?.id, field?.lat, field?.lon]);

  const waterUsed = irrigation.filter((record) => record.status === "completed").reduce((sum, record) => sum + record.water, 0);

  return (
    <div className="space-y-5">
      <PageTitle
        eyebrow="WATER MANAGEMENT"
        title="Irrigation planning"
        description="Calculate an indicative water requirement from measured soil moisture and forecast rainfall."
        action={
          <Button onClick={() => setControlOpen(true)} disabled={!fields.length}>
            <Waves className="h-4 w-4" /> Save control intent
          </Button>
        }
      />

      <DemoNotice>
        Water estimates require an imported measured moisture reading and Open-Meteo rainfall. Modeled soil moisture is not substituted for a field measurement. Saving a control intent does not activate a valve; hardware is not connected.
      </DemoNotice>

      <div className="grid gap-4 lg:grid-cols-12 items-start">
        <Card className="lg:col-span-7 space-y-4">
          <CardHeader
            title="Field water estimate"
            subtitle="Transparent, field-specific planning"
            action={
              <StatusPill tone="demo">
                <Sparkles className="h-3 w-3" /> ESTIMATE
              </StatusPill>
            }
          />

          {field && (
            <label className="block space-y-1.5 text-xs font-semibold">
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">SELECT FIELD</span>
              <SelectInput value={field.id} onChange={(event) => setSelectedId(event.target.value)}>
                {fields.map((item) => (
                  <option value={item.id} key={item.id}>
                    {item.name} · {item.crop}
                  </option>
                ))}
              </SelectInput>
            </label>
          )}

          {field && requirement ? (
            <>
              <div className="flex items-center gap-3.5 rounded-2xl bg-background/60 border border-border/60 p-4">
                <div
                  className={cn(
                    "flex h-12 w-12 items-center justify-center rounded-2xl shrink-0",
                    requirement.netMm > 5 ? "bg-sky-500/15 text-sky-600" : "bg-emerald-500/15 text-emerald-600",
                  )}
                >
                  {requirement.netMm > 5 ? <Droplets className="h-6 w-6" /> : <Check className="h-6 w-6" />}
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    {requirement.netMm > 5 ? "CONSIDER A MEASURED IRRIGATION" : "NO ADDITIONAL WATER ESTIMATED"}
                  </span>
                  <strong className="block font-display text-xl font-extrabold">
                    {requirement.netMm > 5 ? `${Math.round(requirement.netMm)} mm net depth` : "Conditions are near target"}
                  </strong>
                  <p className="text-xs text-muted-foreground">
                    {field.name} · {field.crop} · {field.soil}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-xl bg-background/60 border border-border/60 p-3">
                  <span className="text-[10px] font-bold uppercase text-muted-foreground">EST. WATER VOLUME</span>
                  <strong className="block font-display text-lg font-extrabold mt-0.5">
                    {Math.round(requirement.waterM3).toLocaleString()} <small className="text-xs font-normal">m³</small>
                  </strong>
                </div>
                <div className="rounded-xl bg-background/60 border border-border/60 p-3">
                  <span className="text-[10px] font-bold uppercase text-muted-foreground">CSV SOIL MOISTURE</span>
                  <strong className="block font-display text-lg font-extrabold mt-0.5">
                    {field.moisture}
                    <small className="text-xs font-normal">%</small>
                  </strong>
                </div>
                <div className="rounded-xl bg-background/60 border border-border/60 p-3">
                  <span className="text-[10px] font-bold uppercase text-muted-foreground">EXPECTED RAIN · 3 DAYS</span>
                  <strong className="block font-display text-lg font-extrabold mt-0.5">
                    {weather
                      ? `${weather.daily.slice(0, 3).reduce((sum, day) => sum + day.precipitation_sum, 0).toFixed(1)} mm`
                      : weatherError
                        ? "Unavailable"
                        : "Loading…"}
                  </strong>
                </div>
              </div>

              <div className="rounded-2xl bg-background/50 border border-border/60 p-4 space-y-2 text-xs">
                <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                  <Info className="h-3.5 w-3.5" /> HOW THIS ESTIMATE WORKS
                </div>
                <div className="grid gap-1.5">
                  <div className="flex flex-wrap justify-between gap-2">
                    <span className="text-muted-foreground">Net depth</span>
                    <strong className="font-mono text-[11px]">max(0, moisture deficit − effective rainfall)</strong>
                  </div>
                  <div className="flex flex-wrap justify-between gap-2">
                    <span className="text-muted-foreground">Moisture deficit</span>
                    <strong className="font-mono text-[11px]">
                      ({requirement.target}% − {field.moisture}%) × {requirement.rootDepthMm} mm × soil factor
                    </strong>
                  </div>
                  <div className="flex flex-wrap justify-between gap-2">
                    <span className="text-muted-foreground">Effective rainfall</span>
                    <strong className="font-mono text-[11px]">{requirement.effectiveRainMm.toFixed(1)} mm · 70% of 3-day forecast</strong>
                  </div>
                  <div className="flex flex-wrap justify-between gap-2">
                    <span className="text-muted-foreground">Water volume</span>
                    <strong className="font-mono text-[11px]">net depth × {field.area} ha × 10 = m³</strong>
                  </div>
                </div>
              </div>

              <button
                type="button"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline cursor-pointer"
                onClick={() => setControlOpen(true)}
              >
                Review unconnected control intent <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </>
          ) : (
            <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
              {field ? (
                <>
                  No measured soil-moisture reading for <strong>{field.name}</strong>. Import a real reading from{" "}
                  <Link to="/app/monitoring" className="text-primary font-semibold hover:underline">
                    Live monitoring
                  </Link>{" "}
                  before calculating water needs.
                </>
              ) : (
                <>
                  Add a field to calculate an estimate.{" "}
                  <Link to="/app/fields" className="text-primary font-semibold hover:underline">
                    Manage fields
                  </Link>
                </>
              )}
            </div>
          )}
        </Card>

        <div className="lg:col-span-5 space-y-4">
          <Card className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">RECORDED WATER USE</span>
              <Droplets className="h-4.5 w-4.5 text-sky-600" />
            </div>
            <div className="font-display text-3xl font-extrabold">
              {waterUsed.toFixed(1)} <small className="text-sm font-semibold text-muted-foreground">m³</small>
            </div>
            <p className="text-xs text-muted-foreground">
              {waterUsed > 0 ? "Saved records; verify against a calibrated meter." : "No verified water-meter or irrigation records have been entered."}
            </p>
            <div className="flex items-center justify-between text-xs pt-2 border-t border-border/50">
              <span className="text-muted-foreground">Water meter</span>
              <strong>{waterUsed > 0 ? "Check source" : "Not connected"}</strong>
            </div>
          </Card>

          <Card className="space-y-3">
            <CardHeader title="Zone status" subtitle={field?.name || "Select a field"} />
            <div className="space-y-2">
              {field ? (
                field.zones.map((zone) => (
                  <div key={zone.id} className="flex items-center justify-between rounded-xl bg-background/60 border border-border/60 p-3">
                    <div>
                      <strong className="block text-xs font-bold">{zone.name}</strong>
                      <small className="text-[11px] text-muted-foreground">No zone sensor reading</small>
                    </div>
                    <div className="flex items-center gap-2">
                      <strong className="text-xs">{zone.moisture === null ? "—" : `${zone.moisture}%`}</strong>
                      <StatusPill tone={zone.moisture === null ? "neutral" : "blue"}>
                        {zone.moisture === null ? "No reading" : "Imported"}
                      </StatusPill>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-xs text-muted-foreground">No field zones yet.</p>
              )}
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground pt-1">
              <Info className="h-3.5 w-3.5" /> No physical soil sensors are connected.
            </div>
          </Card>

          <div className="flex items-center gap-2 rounded-xl bg-amber-500/12 border border-amber-500/25 px-3.5 py-2.5 text-xs font-medium text-amber-800 dark:text-amber-300">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>No remote valve hardware is configured.</span>
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="space-y-3">
          <CardHeader title="Recorded water use" subtitle="Metered volumes entered for this workspace · m³" />
          <div className="h-56">
            {recordedWater.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={recordedWater} margin={{ top: 10, left: -20, right: 4, bottom: 0 }}>
                  <CartesianGrid stroke="rgba(128,150,136,0.18)" vertical={false} strokeDasharray="3 5" />
                  <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "#858c83" }} dy={8} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "#858c83" }} />
                  <Tooltip formatter={(value) => [`${value} m³`]} contentStyle={{ borderRadius: 10 }} />
                  <Bar dataKey="amount" fill="#397a58" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center rounded-xl border border-dashed border-border text-xs text-muted-foreground">
                No metered water-use records have been entered.
              </div>
            )}
          </div>
        </Card>

        <Card className="space-y-4">
          <CardHeader
            title="Recent irrigation"
            subtitle="Latest saved records"
            action={<StatusPill tone="neutral">{irrigation.length} records</StatusPill>}
          />
          <div className="space-y-2.5">
            {irrigation.slice(0, 5).map((record) => (
              <div key={record.id} className="flex items-center gap-3 rounded-xl bg-background/60 border border-border/60 p-3">
                <span
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-xl shrink-0",
                    record.status === "intent-recorded"
                      ? "bg-amber-500/15 text-amber-600"
                      : "bg-emerald-500/15 text-emerald-600",
                  )}
                >
                  <Droplets className="h-4 w-4" />
                </span>
                <div className="flex-1 min-w-0">
                  <strong className="block text-xs font-bold truncate">
                    {fields.find((item) => item.id === record.fieldId)?.name || "Removed field"}
                  </strong>
                  <small className="text-[11px] text-muted-foreground">
                    {record.zone} · {record.mode.replace("unconnected-", "unconnected ")} · {new Date(record.date).toLocaleDateString()}
                  </small>
                </div>
                <div className="text-right shrink-0">
                  {record.status === "intent-recorded" ? (
                    <StatusPill tone="amber">Intent only</StatusPill>
                  ) : (
                    <>
                      <strong className="block text-xs font-bold">{record.water.toFixed(1)} m³</strong>
                      <small className="text-[10px] text-muted-foreground">{record.duration} min</small>
                    </>
                  )}
                </div>
              </div>
            ))}
            {!irrigation.length && (
              <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                No irrigation records yet.
              </div>
            )}
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground pt-2 border-t border-border/50">
            <Clock3 className="h-3.5 w-3.5" /> Intent records are not water-meter measurements.
          </div>
        </Card>
      </div>

      <ControlModal
        open={controlOpen}
        fields={fields}
        defaultField={field?.id || ""}
        onClose={() => setControlOpen(false)}
        onConfirm={async (values) => {
          try {
            const result = await api.recordControlIntent({ ...values, confirmed: true });
            addIrrigation(result.record);
            setControlOpen(false);
            notify(result.message);
          } catch (reason) {
            notify(reason instanceof Error ? reason.message : "Could not record demo command.", "error");
          }
        }}
      />
    </div>
  );
}

function ControlModal({
  open,
  fields,
  defaultField,
  onClose,
  onConfirm,
}: {
  open: boolean;
  fields: Field[];
  defaultField: string;
  onClose: () => void;
  onConfirm: (values: { fieldId: string; zone: string; command: "start" | "stop" }) => Promise<void>;
}) {
  const [fieldId, setFieldId] = useState(defaultField);
  const [zone, setZone] = useState("All zones");
  const [command, setCommand] = useState<"start" | "stop">("start");
  const [confirmed, setConfirmed] = useState(false);
  const field = fields.find((item) => item.id === fieldId) || fields[0];
  if (!open) return null;

  return (
    <Modal title="Save an irrigation control intent" eyebrow="CONFIRMATION REQUIRED" onClose={onClose}>
      <div className="space-y-4">
        <div className="flex items-start gap-2.5 rounded-xl bg-amber-500/12 border border-amber-500/25 p-3 text-xs text-amber-800 dark:text-amber-300">
          <AlertTriangle className="h-4.5 w-4.5 shrink-0 mt-0.5" />
          <div>
            <strong className="block">No physical valve will be activated</strong>
            <p className="opacity-85 mt-0.5">This saves an unconnected intent in the workspace history only.</p>
          </div>
        </div>
        <label className="block space-y-1 text-xs font-semibold">
          <span>Field</span>
          <SelectInput
            value={field?.id || ""}
            onChange={(event) => {
              setFieldId(event.target.value);
              setZone("All zones");
            }}
          >
            {fields.map((item) => (
              <option value={item.id} key={item.id}>
                {item.name}
              </option>
            ))}
          </SelectInput>
        </label>
        <label className="block space-y-1 text-xs font-semibold">
          <span>Zone</span>
          <SelectInput value={zone} onChange={(event) => setZone(event.target.value)}>
            <option>All zones</option>
            {field?.zones.map((item) => (
              <option key={item.id}>{item.name}</option>
            ))}
          </SelectInput>
        </label>
        <label className="block space-y-1 text-xs font-semibold">
          <span>Intent</span>
          <SelectInput value={command} onChange={(event) => setCommand(event.target.value as "start" | "stop")}>
            <option value="start">Start irrigation (intent only)</option>
            <option value="stop">Stop irrigation (intent only)</option>
          </SelectInput>
        </label>
        <label className="flex items-center gap-2 text-xs text-foreground cursor-pointer">
          <input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} className="accent-emerald-600" />
          <span>I understand this will not control or activate a physical device.</span>
        </label>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={!confirmed || !field} onClick={() => field && void onConfirm({ fieldId: field.id, zone, command })}>
            <Plus className="h-4 w-4" /> Save intent
          </Button>
        </div>
      </div>
    </Modal>
  );
}
