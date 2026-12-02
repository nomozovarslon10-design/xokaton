import { useMemo, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import { Activity, Battery, Cpu, Droplets, FileDown, Plus, Radio, Search, Signal, Trash2, Upload, Wifi, WifiOff } from "lucide-react";
import { api } from "../api";
import { useFarmData } from "../components/DataStore";
import { Button, Card, CardHeader, DemoNotice, EmptyState, Modal, PageTitle, StatusPill } from "../components/Shared";
import { useToast } from "../components/Toast";
import type { Device, FieldObservation } from "../types";
import { Input, SelectInput } from "../components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/ui/table";
import { cn } from "@/lib/utils";

export function Monitoring() {
  const { fields, devices, observations, addDevice, removeDevice, refresh } = useFarmData();
  const notify = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [selectedId, setSelectedId] = useState(devices[0]?.id || "");
  const [addOpen, setAddOpen] = useState(false);

  const selected = devices.find((device) => device.id === selectedId) || devices[0];
  const filtered = useMemo(
    () =>
      devices.filter(
        (device) =>
          (filter === "all" || device.status === filter) &&
          `${device.id} ${device.name} ${fields.find((field) => field.id === device.fieldId)?.name || ""}`
            .toLowerCase()
            .includes(query.toLowerCase()),
      ),
    [devices, fields, filter, query],
  );
  const onlineCount = devices.filter((device) => device.status === "online" && device.dataMode !== "simulated").length;
  const simulatedDevices = devices.filter((device) => device.dataMode === "simulated");
  const batteryAverage = simulatedDevices.length
    ? Math.round(simulatedDevices.reduce((sum, device) => sum + device.battery, 0) / simulatedDevices.length)
    : null;

  function downloadCsvTemplate() {
    const header = "field_name,observed_at,soil_moisture,soil_temperature,air_temperature,humidity,battery,signal";
    const url = URL.createObjectURL(new Blob([`${header}\r\n`], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "agronova-observations-template.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function importCsv(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const table = parseCsv(await file.text());
      if (table.length < 2) throw new Error("CSV must include a header and at least one observation row.");
      const headers = table[0].map((header) => header.trim().replace(/^\uFEFF/, "").toLowerCase());
      const requiredHeaders = ["field_name", "observed_at"];
      const missingHeaders = requiredHeaders.filter((header) => !headers.includes(header));
      if (missingHeaders.length) throw new Error(`Missing CSV columns: ${missingHeaders.join(", ")}.`);
      const column = (name: string) => headers.indexOf(name);
      const metricColumns = ["soil_moisture", "soil_temperature", "air_temperature", "humidity", "battery", "signal"];
      if (!metricColumns.some((name) => column(name) >= 0)) throw new Error(`Include at least one metric column: ${metricColumns.join(", ")}.`);

      const imported: Omit<FieldObservation, "id" | "source">[] = table
        .slice(1)
        .map((cells, rowIndex) => {
          const rowNumber = rowIndex + 2;
          const fieldName = cells[column("field_name")]?.trim();
          const field = fields.find((item) => item.name.toLowerCase() === fieldName?.toLowerCase());
          if (!field) throw new Error(`Row ${rowNumber}: field "${fieldName || ""}" does not match a field in AgroNova.`);
          const observedAt = cells[column("observed_at")]?.trim();
          if (!observedAt || !Number.isFinite(Date.parse(observedAt))) throw new Error(`Row ${rowNumber}: observed_at must be a valid date or timestamp.`);
          const observation: Omit<FieldObservation, "id" | "source"> = { fieldId: field.id, observedAt };
          const properties = {
            soil_moisture: "soilMoisture",
            soil_temperature: "soilTemperature",
            air_temperature: "airTemperature",
            humidity: "humidity",
            battery: "battery",
            signal: "signal",
          } as const;
          for (const [header, property] of Object.entries(properties)) {
            const index = column(header);
            const cell = index < 0 ? "" : cells[index]?.trim() || "";
            if (!cell) continue;
            const value = Number(cell);
            if (!Number.isFinite(value)) throw new Error(`Row ${rowNumber}: ${header} must be a number.`);
            observation[property] = value;
          }
          if (!Object.keys(properties).some((key) => observation[properties[key as keyof typeof properties]] !== undefined)) {
            throw new Error(`Row ${rowNumber}: enter at least one sensor value.`);
          }
          return observation;
        })
        .filter((row) => row.fieldId);

      if (!imported.length) throw new Error("No valid observation rows found.");
      const result = await api.importObservations(imported);
      await refresh();
      notify(`${result.imported} CSV observation${result.imported === 1 ? "" : "s"} imported.`);
    } catch (reason) {
      notify(reason instanceof Error ? reason.message : "Could not import CSV readings.", "error");
    } finally {
      input.value = "";
    }
  }

  async function handleDelete(device: Device) {
    if (!window.confirm(`Remove ${device.name} (${device.id}) from this workspace?`)) return;
    try {
      await removeDevice(device.id);
      setSelectedId(devices.find((item) => item.id !== device.id)?.id || "");
      notify("Device removed.");
    } catch (reason) {
      notify(reason instanceof Error ? reason.message : "Could not remove device.", "error");
    }
  }

  return (
    <div className="space-y-5">
      <PageTitle
        eyebrow="SENSOR NETWORK"
        title="Device monitoring"
        description="Review registered equipment and import user-provided measurements."
        action={
          <>
            <Button variant="outline" onClick={downloadCsvTemplate}>
              <FileDown className="h-4 w-4" /> CSV template
            </Button>
            <Button variant="outline" onClick={() => fileInput.current?.click()}>
              <Upload className="h-4 w-4" /> Import readings
            </Button>
            <Button variant="outline" onClick={() => void refresh().then(() => notify("Monitoring data refreshed."))}>
              <Activity className="h-4 w-4" /> Refresh data
            </Button>
            <Button onClick={() => setAddOpen(true)}>
              <Plus className="h-4 w-4" /> Register device
            </Button>
            <input ref={fileInput} type="file" accept=".csv,text/csv" hidden onChange={(event) => void importCsv(event)} />
          </>
        }
      />

      <DemoNotice>
        No hardware or MQTT feed is connected. Registered devices remain unconfigured; CSV imports are user-provided records and do not connect physical sensors.
      </DemoNotice>

      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-4 space-y-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">PHYSICAL DEVICES ONLINE</span>
          <strong className="block font-display text-2xl font-extrabold">{onlineCount}</strong>
          <span className="text-xs text-muted-foreground">No live hardware feed configured</span>
        </Card>
        <Card className="p-4 space-y-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">MEASURED BATTERY</span>
          <strong className="block font-display text-2xl font-extrabold">
            {batteryAverage === null ? "—" : `${batteryAverage}%`}
          </strong>
          <span className="text-xs text-muted-foreground">{batteryAverage === null ? "No hardware reading" : "Simulated device example"}</span>
        </Card>
        <Card className="p-4 space-y-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">LIVE HARDWARE ALERTS</span>
          <strong className="block font-display text-2xl font-extrabold text-amber-600">—</strong>
          <span className="text-xs text-muted-foreground">Telemetry is not connected</span>
        </Card>
        <Card className="p-4 space-y-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">REGISTERED DEVICE RECORDS</span>
          <strong className="block font-display text-2xl font-extrabold">{devices.length}</strong>
          <span className="text-xs text-muted-foreground">Registration does not connect a sensor</span>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-12 items-start">
        <Card className="lg:col-span-7 space-y-4">
          <CardHeader
            title="Registered devices"
            subtitle={`${devices.length} devices across ${fields.length} fields`}
            action={<StatusPill tone="neutral">No live feed</StatusPill>}
          />
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-3" />
              <Input
                className="pl-9"
                placeholder="Search device or field…"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
            <SelectInput
              className="sm:w-40"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              aria-label="Filter device status"
            >
              <option value="all">All statuses</option>
              <option value="simulated">Simulated</option>
              <option value="online">Online</option>
              <option value="attention">Needs attention</option>
              <option value="offline">Offline</option>
            </SelectInput>
          </div>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Device</TableHead>
                <TableHead>Field</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Last update</TableHead>
                <TableHead className="w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((device) => (
                <TableRow
                  key={device.id}
                  data-state={selected?.id === device.id ? "selected" : undefined}
                  className="cursor-pointer"
                  onClick={() => setSelectedId(device.id)}
                >
                  <TableCell>
                    <div className="flex items-center gap-2.5">
                      <span
                        className={cn(
                          "flex h-8 w-8 items-center justify-center rounded-xl shrink-0",
                          device.dataMode === "unconfigured"
                            ? "bg-muted text-muted-foreground"
                            : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
                        )}
                      >
                        <Cpu className="h-4 w-4" />
                      </span>
                      <div>
                        <strong className="block font-semibold">{device.name}</strong>
                        <small className="text-[10px] text-muted-foreground font-mono">{device.id}</small>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>{fields.find((field) => field.id === device.fieldId)?.name || <span className="text-muted-foreground">Unassigned</span>}</TableCell>
                  <TableCell>
                    <StatusPill
                      tone={
                        device.status === "online"
                          ? "green"
                          : device.status === "attention"
                            ? "amber"
                            : device.status === "simulated"
                              ? "demo"
                              : "neutral"
                      }
                    >
                      {device.dataMode === "unconfigured"
                        ? "Unconfigured"
                        : device.status === "simulated"
                          ? "Simulated"
                          : device.status === "online"
                            ? "Online"
                            : device.status === "attention"
                              ? "Attention"
                              : "Offline"}
                    </StatusPill>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{device.lastSeen}</TableCell>
                  <TableCell>
                    <button
                      type="button"
                      className="rounded-lg p-1.5 text-muted-foreground hover:bg-rose-500/15 hover:text-rose-600 cursor-pointer"
                      aria-label={`Remove ${device.name}`}
                      onClick={(event) => {
                        event.stopPropagation();
                        void handleDelete(device);
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </TableCell>
                </TableRow>
              ))}
              {!filtered.length && (
                <TableRow>
                  <TableCell colSpan={5}>
                    <EmptyState title="No devices found" description="Try a different search or register a device." />
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </Card>

        <Card className="lg:col-span-5 space-y-4">
          {selected ? (
            <>
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 shrink-0">
                  <Cpu className="h-5 w-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">DEVICE DETAILS</div>
                  <h2 className="font-display text-base font-bold truncate">{selected.name}</h2>
                  <span className="text-xs text-muted-foreground">
                    {selected.id} · {fields.find((field) => field.id === selected.fieldId)?.name || "Unassigned"}
                  </span>
                </div>
                <StatusPill tone={selected.status === "simulated" ? "demo" : "neutral"}>
                  {selected.dataMode === "unconfigured" ? "Unconfigured" : "Simulated demo"}
                </StatusPill>
              </div>

              {selected.dataMode === "simulated" ? (
                <div className="grid grid-cols-2 gap-2.5">
                  <SensorValue icon={<Droplets className="h-4 w-4" />} name="Soil moisture" value={selected.soilMoisture} unit="%" />
                  <SensorValue icon={<Activity className="h-4 w-4" />} name="Soil temperature" value={selected.soilTemperature} unit="°C" />
                  <SensorValue icon={<Activity className="h-4 w-4" />} name="Air temperature" value={selected.airTemperature} unit="°C" />
                  <SensorValue icon={<Activity className="h-4 w-4" />} name="Humidity" value={selected.humidity} unit="%" />
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-border p-6 text-center space-y-1.5">
                  <WifiOff className="h-5 w-5 mx-auto text-muted-foreground" />
                  <strong className="block text-sm font-bold">Waiting for hardware setup</strong>
                  <p className="text-xs text-muted-foreground">This device is registered but not configured. It has no telemetry connection.</p>
                </div>
              )}

              {selected.dataMode === "simulated" && (
                <div className="space-y-2.5 pt-2 border-t border-border/50 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                      <Battery className="h-3.5 w-3.5" /> Example battery
                    </span>
                    <strong>{selected.battery}%</strong>
                  </div>
                  <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                    <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${selected.battery}%` }} />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                      <Signal className="h-3.5 w-3.5" /> Example signal
                    </span>
                    <strong>{selected.signal}%</strong>
                  </div>
                  <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                    <div className="h-full bg-sky-600 rounded-full" style={{ width: `${selected.signal}%` }} />
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-2 border-t border-border/50">
                <span className="inline-flex items-center gap-1.5">
                  <Wifi className="h-3.5 w-3.5" />
                  {selected.dataMode === "simulated" ? `Example · ${selected.lastSeen}` : "Never connected"}
                </span>
                <span className="font-bold uppercase">{selected.dataMode === "simulated" ? "SIMULATED FEED" : "NOT CONNECTED"}</span>
              </div>
            </>
          ) : (
            <EmptyState title="Select a device" description="Choose a device from the list to see details." />
          )}
        </Card>
      </div>

      <Card className="space-y-4">
        <CardHeader
          title="Imported field observations"
          subtitle="User-provided CSV readings · newest first"
          action={<StatusPill tone="blue">{observations.length} records</StatusPill>}
        />
        {observations.length ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Field</TableHead>
                <TableHead>Observed at</TableHead>
                <TableHead>Soil moisture</TableHead>
                <TableHead>Soil temp</TableHead>
                <TableHead>Air temp</TableHead>
                <TableHead>Humidity</TableHead>
                <TableHead>Source</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {observations.slice(0, 10).map((record) => (
                <TableRow key={record.id}>
                  <TableCell className="font-semibold">
                    {fields.find((field) => field.id === record.fieldId)?.name || "Removed field"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{new Date(record.observedAt).toLocaleString()}</TableCell>
                  <TableCell>{record.soilMoisture == null ? "—" : `${record.soilMoisture}%`}</TableCell>
                  <TableCell>{record.soilTemperature == null ? "—" : `${record.soilTemperature}°C`}</TableCell>
                  <TableCell>{record.airTemperature == null ? "—" : `${record.airTemperature}°C`}</TableCell>
                  <TableCell>{record.humidity == null ? "—" : `${record.humidity}%`}</TableCell>
                  <TableCell>
                    <StatusPill tone="blue">CSV import</StatusPill>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <EmptyState
            title="No measured readings imported"
            description="Download the CSV template, add values you actually measured, and import it here. Demo values stay separate."
          />
        )}
      </Card>

      <DeviceModal
        open={addOpen}
        fields={fields}
        onClose={() => setAddOpen(false)}
        onSave={async (values) => {
          try {
            await addDevice(values);
            setAddOpen(false);
            notify("Device registered as unconfigured. No hardware connection was made.");
          } catch (reason) {
            notify(reason instanceof Error ? reason.message : "Could not register device.", "error");
            throw reason;
          }
        }}
      />
    </div>
  );
}

function parseCsv(text: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (character === '"') {
      if (quoted && text[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (character === "," && !quoted) {
      row.push(cell);
      cell = "";
    } else if ((character === "\n" || character === "\r") && !quoted) {
      if (character === "\r" && text[index + 1] === "\n") index += 1;
      row.push(cell);
      if (row.some((value) => value.trim())) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += character;
    }
  }
  if (quoted) throw new Error("CSV contains an unclosed quoted value.");
  if (cell || row.length) {
    row.push(cell);
    if (row.some((value) => value.trim())) rows.push(row);
  }
  return rows;
}

function SensorValue({ icon, name, value, unit }: { icon: ReactNode; name: string; value: number | null; unit: string }) {
  return (
    <div className="rounded-xl bg-background/60 border border-border/60 p-3 space-y-1">
      <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300 text-xs">
        {icon}
        <span className="text-[11px] text-muted-foreground">{name}</span>
      </div>
      <strong className="block font-display text-lg font-extrabold">
        {value == null ? "—" : value}
        <small className="text-xs font-semibold text-muted-foreground ml-0.5">{value == null ? "" : unit}</small>
      </strong>
    </div>
  );
}

function DeviceModal({
  open,
  fields,
  onClose,
  onSave,
}: {
  open: boolean;
  fields: { id: string; name: string }[];
  onClose: () => void;
  onSave: (values: { name: string; fieldId: string }) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [fieldId, setFieldId] = useState(fields[0]?.id || "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  if (!open) return null;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      await onSave({ name: name.trim(), fieldId });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not register device.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal title="Register a device" eyebrow="DEVICE MANAGEMENT" onClose={onClose}>
      <form className="space-y-4" onSubmit={(event) => void submit(event)}>
        <div className="flex items-start gap-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 p-3 text-xs text-muted-foreground">
          <Radio className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
          <span>Registration creates an unconfigured device record. It does not connect to a sensor.</span>
        </div>
        <label className="block space-y-1 text-xs font-semibold">
          <span>Device name</span>
          <Input required maxLength={70} value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. North field soil probe" />
        </label>
        <label className="block space-y-1 text-xs font-semibold">
          <span>Assign to field</span>
          <SelectInput value={fieldId} onChange={(event) => setFieldId(event.target.value)}>
            <option value="">Unassigned</option>
            {fields.map((field) => (
              <option value={field.id} key={field.id}>
                {field.name}
              </option>
            ))}
          </SelectInput>
        </label>
        {error && <div className="text-xs text-rose-600">{error}</div>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={saving}>{saving ? "Registering…" : "Register device"}</Button>
        </div>
      </form>
    </Modal>
  );
}
