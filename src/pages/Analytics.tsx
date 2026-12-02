import { useMemo, useState } from "react";
import { ArrowDownToLine, ArrowUpRight, Droplets, Gauge, Leaf, Radio } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useFarmData } from "../components/DataStore";
import { Button, Card, CardHeader, DemoNotice, MetricCard, PageTitle, StatusPill } from "../components/Shared";
import { useToast } from "../components/Toast";
import { SelectInput } from "../components/ui/input";
import { cn } from "@/lib/utils";

export function Analytics() {
  const { fields, devices, observations, irrigation } = useFarmData();
  const [period, setPeriod] = useState("7 days");
  const notify = useToast();

  const totalWater = irrigation.reduce((sum, record) => sum + record.water, 0);
  const measuredMoisture = fields.filter((field) => field.moisture !== null && field.moistureSource === "csv");
  const avgMoisture = measuredMoisture.length
    ? Math.round(measuredMoisture.reduce((sum, field) => sum + (field.moisture || 0), 0) / measuredMoisture.length)
    : null;
  const active = devices.filter((device) => device.status === "online" && device.dataMode !== "simulated").length;
  const hasImportedMoisture = observations.some((record) => record.soilMoisture != null);
  const hasImportedTemperature = observations.some((record) => record.soilTemperature != null || record.airTemperature != null);
  const periodStart = Date.now() - Number.parseInt(period, 10) * 24 * 60 * 60 * 1000;
  const periodObservations = useMemo(() => observations.filter((record) => Date.parse(record.observedAt) >= periodStart), [observations, periodStart]);
  const comparison = useMemo(
    () =>
      fields.map((field) => ({
        name: field.name.length > 13 ? `${field.name.slice(0, 12)}…` : field.name,
        moisture: field.moistureSource === "csv" ? field.moisture : null,
        area: field.area,
        source: field.moistureSource || "none",
      })),
    [fields],
  );
  const waterSeries = useMemo(
    () =>
      irrigation
        .filter((record) => record.status === "completed" && record.water > 0 && Date.parse(record.date) >= periodStart)
        .slice()
        .reverse()
        .map((record) => ({
          day: new Date(record.date).toLocaleDateString("en", { month: "short", day: "numeric" }),
          amount: record.water,
        })),
    [irrigation, periodStart],
  );
  const observedMoisture = useMemo(
    () =>
      periodObservations
        .filter((record) => record.soilMoisture != null)
        .slice()
        .reverse()
        .map((record) => ({
          day: new Date(record.observedAt).toLocaleString("en", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }),
          [record.fieldId]: record.soilMoisture,
        })),
    [periodObservations],
  );
  const moistureFieldIds = Array.from(new Set(periodObservations.filter((record) => record.soilMoisture != null).map((record) => record.fieldId)));
  const observedTemperatures = useMemo(
    () =>
      periodObservations
        .filter((record) => record.soilTemperature != null || record.airTemperature != null)
        .slice()
        .reverse()
        .map((record) => ({
          day: new Date(record.observedAt).toLocaleString("en", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }),
          [`${record.fieldId}_soil`]: record.soilTemperature,
          [`${record.fieldId}_air`]: record.airTemperature,
        })),
    [periodObservations],
  );
  const temperatureFieldIds = Array.from(
    new Set(periodObservations.filter((record) => record.soilTemperature != null || record.airTemperature != null).map((record) => record.fieldId)),
  );

  function downloadReport() {
    const header = [
      "record_type",
      "field",
      "crop_or_zone",
      "date",
      "area_ha",
      "moisture_percent",
      "soil_temperature_c",
      "air_temperature_c",
      "humidity_percent",
      "battery_percent",
      "signal_percent",
      "water_m3",
      "status",
      "source",
    ];
    const rows = [
      ...fields.map((field) => [
        "field",
        field.name,
        field.crop,
        field.planted,
        field.area,
        field.moisture ?? "",
        field.temperature ?? "",
        "",
        "",
        "",
        "",
        "",
        "active",
        field.moistureSource || "none",
      ]),
      ...observations.map((record) => [
        "observation",
        fields.find((field) => field.id === record.fieldId)?.name || "Removed field",
        "Field observation",
        record.observedAt,
        "",
        record.soilMoisture ?? "",
        record.soilTemperature ?? "",
        record.airTemperature ?? "",
        record.humidity ?? "",
        record.battery ?? "",
        record.signal ?? "",
        "",
        "CSV import",
        record.source,
      ]),
      ...irrigation.map((record) => [
        "irrigation",
        fields.find((field) => field.id === record.fieldId)?.name || "Removed field",
        record.zone,
        record.date,
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        record.water,
        record.status,
        record.mode,
      ]),
      ...devices.map((device) => [
        "device",
        device.name,
        device.id,
        device.lastSeen,
        "",
        device.soilMoisture ?? "",
        device.soilTemperature ?? "",
        device.airTemperature ?? "",
        device.humidity ?? "",
        device.battery,
        device.signal,
        "",
        device.status,
        device.dataMode,
      ]),
    ];
    const csv = [header, ...rows].map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `agronova-farm-report-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    notify("CSV report downloaded.");
  }

  return (
    <div className="space-y-5">
      <PageTitle
        eyebrow="FARM PERFORMANCE"
        title="Analytics & reports"
        description="Review field trends and share a clear snapshot of your operation."
        action={
          <Button onClick={downloadReport}>
            <ArrowDownToLine className="h-4 w-4" /> Download CSV report
          </Button>
        }
      />

      <DemoNotice>
        Charts and reports use only records saved in this account. No sample history is generated. Imported CSV rows retain their source and timestamp.
      </DemoNotice>

      <Card className="flex items-center justify-between gap-3 py-3.5">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">REPORTING PERIOD</span>
          <strong className="block text-sm font-bold">CSV observation charts</strong>
        </div>
        <SelectInput
          className="w-36"
          value={period}
          onChange={(event) => setPeriod(event.target.value)}
          disabled={!observations.length}
          aria-label="Select report period"
        >
          <option>7 days</option>
          <option>30 days</option>
          <option>90 days</option>
        </SelectInput>
      </Card>

      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Measured soil moisture"
          value={avgMoisture === null ? "—" : avgMoisture}
          unit={avgMoisture === null ? "" : "%"}
          icon={<Droplets className="h-4.5 w-4.5" />}
          delta={hasImportedMoisture ? "CSV observations" : "No field measurement yet"}
        />
        <MetricCard
          label="Recorded water use"
          value={totalWater.toFixed(1)}
          unit="m³"
          icon={<Gauge className="h-4.5 w-4.5" />}
          delta={totalWater > 0 ? "Saved records; verify source" : "No meter data"}
          tone="blue"
        />
        <MetricCard
          label="Physical devices connected"
          value={active}
          unit="devices"
          icon={<Radio className="h-4.5 w-4.5" />}
          delta="No hardware integration"
          tone="lime"
        />
        <MetricCard
          label="Registered fields"
          value={fields.length}
          icon={<Leaf className="h-4.5 w-4.5" />}
          delta={`${fields.reduce((sum, field) => sum + field.area, 0).toFixed(1)} hectares`}
          tone="amber"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="space-y-3">
          <CardHeader
            title="Soil moisture by field"
            subtitle={`${period} · imported readings · %`}
            action={<StatusPill tone={hasImportedMoisture ? "blue" : "neutral"}>{hasImportedMoisture ? "MEASURED" : "NO READINGS"}</StatusPill>}
          />
          <div className="h-56">
            {observedMoisture.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={observedMoisture} margin={{ left: -20, right: 6, top: 10, bottom: 0 }}>
                  <CartesianGrid stroke="rgba(128,150,136,0.18)" strokeDasharray="3 5" vertical={false} />
                  <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "#858c83" }} dy={8} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "#858c83" }} tickFormatter={(value) => `${value}%`} />
                  <Tooltip formatter={(value) => [`${value}%`]} contentStyle={{ borderRadius: 10 }} />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: 11, paddingTop: 10 }} />
                  {moistureFieldIds.map((id, index) => (
                    <Line
                      key={id}
                      type="monotone"
                      dataKey={id}
                      name={fields.find((field) => field.id === id)?.name || "Field"}
                      stroke={index % 2 ? "#d39a55" : "#3b7c58"}
                      strokeWidth={2}
                      dot
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center rounded-xl border border-dashed border-border text-xs text-muted-foreground">
                No moisture observations in the selected period.
              </div>
            )}
          </div>
        </Card>

        <Card className="space-y-3">
          <CardHeader title="Water consumption" subtitle={`${period} · recorded meter volumes · m³`} />
          <div className="h-56">
            {waterSeries.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={waterSeries} margin={{ left: -20, right: 5, top: 12, bottom: 0 }}>
                  <CartesianGrid stroke="rgba(128,150,136,0.18)" strokeDasharray="3 5" vertical={false} />
                  <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "#858c83" }} dy={8} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "#858c83" }} />
                  <Tooltip formatter={(value) => [`${value} m³`]} contentStyle={{ borderRadius: 10 }} />
                  <Bar dataKey="amount" fill="#6b9b75" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center rounded-xl border border-dashed border-border text-xs text-muted-foreground">
                No verified meter records in this period.
              </div>
            )}
          </div>
        </Card>

        <Card className="space-y-3">
          <CardHeader
            title="Temperature history"
            subtitle={`Soil vs. air · °C · ${period} imported readings`}
            action={<StatusPill tone={hasImportedTemperature ? "green" : "neutral"}>{hasImportedTemperature ? "MEASURED" : "NO READINGS"}</StatusPill>}
          />
          <div className="h-56">
            {observedTemperatures.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={observedTemperatures} margin={{ left: -20, right: 6, top: 10, bottom: 0 }}>
                  <CartesianGrid stroke="rgba(128,150,136,0.18)" strokeDasharray="3 5" vertical={false} />
                  <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "#858c83" }} dy={8} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "#858c83" }} tickFormatter={(value) => `${value}°`} />
                  <Tooltip formatter={(value) => [`${value}°C`]} contentStyle={{ borderRadius: 10 }} />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: 11, paddingTop: 10 }} />
                  {temperatureFieldIds.flatMap((id, index) => [
                    <Line
                      key={`${id}-soil`}
                      dataKey={`${id}_soil`}
                      name={`${fields.find((field) => field.id === id)?.name || "Field"} soil`}
                      type="monotone"
                      stroke={index % 2 ? "#538263" : "#6b9b75"}
                      strokeWidth={2}
                      connectNulls
                      dot
                    />,
                    <Line
                      key={`${id}-air`}
                      dataKey={`${id}_air`}
                      name={`${fields.find((field) => field.id === id)?.name || "Field"} air`}
                      type="monotone"
                      stroke={index % 2 ? "#d69452" : "#e2a35c"}
                      strokeWidth={2}
                      connectNulls
                      dot
                    />,
                  ])}
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center rounded-xl border border-dashed border-border text-xs text-muted-foreground">
                No temperature observations in the selected period.
              </div>
            )}
          </div>
        </Card>

        <Card className="space-y-4">
          <CardHeader title="Field comparison" subtitle="Imported soil-moisture readings · no target assumptions" />
          <div className="space-y-2.5">
            {comparison.map((item) => (
              <div key={item.name} className="flex items-center gap-3 text-xs">
                <div className="w-36 truncate">
                  <strong className="block truncate">{item.name}</strong>
                  <span className="text-[10px] text-muted-foreground">
                    {item.area} ha · {item.moisture === null ? "No reading" : item.source === "csv" ? "CSV" : "Unverified"}
                  </span>
                </div>
                <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
                  {item.moisture !== null && <div className="h-full rounded-full bg-emerald-600" style={{ width: `${item.moisture}%` }} />}
                </div>
                <strong className="w-10 text-right">{item.moisture === null ? "—" : `${item.moisture}%`}</strong>
              </div>
            ))}
            {!comparison.length && <p className="text-xs text-muted-foreground">Add fields to compare.</p>}
          </div>
        </Card>
      </div>

      <Card className="space-y-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
            <Radio className="h-5 w-5" />
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">DEVICE NETWORK</div>
            <h2 className="font-display text-base font-bold">Connectivity snapshot</h2>
            <p className="text-xs text-muted-foreground">Only configured hardware connections can report status.</p>
          </div>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {devices.slice(0, 4).map((device) => (
            <div key={device.id} className="rounded-xl bg-background/60 border border-border/60 p-3 flex items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <strong className="block truncate">{device.name}</strong>
                <span className="text-[11px] text-muted-foreground capitalize">{device.status}</span>
              </div>
              <span
                className={cn(
                  "h-2.5 w-2.5 rounded-full shrink-0",
                  device.status === "online" ? "bg-emerald-500" : device.status === "simulated" ? "bg-lime-500" : "bg-slate-400",
                )}
              />
            </div>
          ))}
          {!devices.length && <span className="text-xs text-muted-foreground">No devices registered.</span>}
        </div>
        <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <ArrowUpRight className="h-3.5 w-3.5" /> Historical device uptime requires a verified hardware data feed.
        </div>
      </Card>
    </div>
  );
}
