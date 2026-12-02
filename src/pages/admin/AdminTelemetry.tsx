import { useEffect, useState } from "react";
import { Cpu, Droplets, RefreshCw } from "lucide-react";
import { api } from "@/api";
import type { AdminTelemetryData } from "@/types";
import { Button, Card, CardHeader, EmptyState, PageLoader, PageTitle, StatusPill } from "@/components/Shared";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export function AdminTelemetry() {
  const [data, setData] = useState<AdminTelemetryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      setData(await api.admin.telemetry());
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load global telemetry.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  if (loading) return <PageLoader label="Loading global fleet telemetry…" />;
  if (error || !data) {
    return (
      <Card className="p-8 text-center space-y-3">
        <strong className="text-destructive font-bold">Could not load telemetry</strong>
        <p className="text-xs text-muted-foreground">{error}</p>
        <Button variant="outline" onClick={() => void load()}>
          Retry
        </Button>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      <PageTitle
        eyebrow="FLEET GOVERNANCE"
        title="Global telemetry"
        description="Inspect all registered sensor records and irrigation intents across every tenant workspace."
        action={
          <Button variant="outline" onClick={() => void load()}>
            <RefreshCw className="h-4 w-4" /> Refresh
          </Button>
        }
      />

      <Card className="space-y-4">
        <CardHeader
          title="Cross-tenant device fleet"
          subtitle={`${data.devices.length} registered devices across all farms`}
          action={<StatusPill tone="blue">{data.devices.length} devices</StatusPill>}
        />
        {data.devices.length ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Device</TableHead>
                <TableHead>Tenant</TableHead>
                <TableHead>Field</TableHead>
                <TableHead>Data Mode</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Battery / Signal</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.devices.map((d) => (
                <TableRow key={d.id}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Cpu className="h-4 w-4 text-emerald-600" />
                      <div>
                        <strong className="block">{d.name}</strong>
                        <span className="text-[10px] font-mono text-muted-foreground">{d.id}</span>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <strong className="block">{d.ownerName}</strong>
                    <span className="text-[11px] text-muted-foreground">{d.ownerEmail}</span>
                  </TableCell>
                  <TableCell>{d.fieldName}</TableCell>
                  <TableCell>
                    <StatusPill tone={d.dataMode === "simulated" ? "demo" : "neutral"}>{d.dataMode}</StatusPill>
                  </TableCell>
                  <TableCell>
                    <StatusPill tone={d.status === "online" ? "green" : d.status === "simulated" ? "demo" : "neutral"}>
                      {d.status}
                    </StatusPill>
                  </TableCell>
                  <TableCell className="font-mono text-[11px]">
                    {d.battery}% · {d.signal}%
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <EmptyState title="No platform devices" description="No tenants have registered sensor devices yet." />
        )}
      </Card>

      <Card className="space-y-4">
        <CardHeader
          title="Platform irrigation control intents"
          subtitle="All confirmed control intents logged across tenants"
          action={<StatusPill tone="amber">{data.irrigation.length} events</StatusPill>}
        />
        {data.irrigation.length ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tenant</TableHead>
                <TableHead>Field / Zone</TableHead>
                <TableHead>Mode</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Timestamp</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.irrigation.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>
                    <strong className="block">{r.ownerName}</strong>
                    <span className="text-[11px] text-muted-foreground">{r.ownerEmail}</span>
                  </TableCell>
                  <TableCell>
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <Droplets className="h-3.5 w-3.5 text-sky-600" /> {r.fieldName} · {r.zone}
                    </span>
                  </TableCell>
                  <TableCell className="font-mono text-[11px]">{r.mode}</TableCell>
                  <TableCell>
                    <StatusPill tone={r.status === "intent-recorded" ? "amber" : "green"}>{r.status}</StatusPill>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{new Date(r.date).toLocaleString()}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <EmptyState title="No irrigation intents" description="Confirmed irrigation control intents will appear here." />
        )}
      </Card>
    </div>
  );
}
