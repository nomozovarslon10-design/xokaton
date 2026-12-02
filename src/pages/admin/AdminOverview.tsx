import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  Cpu,
  Database,
  Layers3,
  Radio,
  Server,
  ShieldAlert,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "@/api";
import type { AdminOverviewData } from "@/types";
import { Card, CardHeader, MetricCard, PageLoader, PageTitle, StatusPill } from "@/components/Shared";
import { Button } from "@/components/ui/button";

export function AdminOverview() {
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      setData(await api.admin.overview());
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load platform overview.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  if (loading) return <PageLoader label="Loading Super Admin telemetry…" />;
  if (error || !data) {
    return (
      <Card className="p-8 text-center space-y-3">
        <strong className="text-destructive font-bold">Could not load Super Admin overview</strong>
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
        eyebrow="SUPER ADMIN COMMAND"
        title="Platform overview"
        description="Cross-tenant farm footprint, RBAC distribution, integration health, and recent governance events."
        action={
          <Button variant="outline" asChild>
            <Link to="/admin/users">
              <Users className="h-4 w-4" /> Manage Users & RBAC
            </Link>
          </Button>
        }
      />

      {data.featureFlags.maintenanceMode && (
        <div className="rounded-2xl border border-rose-500/35 bg-rose-500/12 px-4 py-3 text-xs font-semibold text-rose-700 dark:text-rose-300 flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          Maintenance Mode is currently ENABLED in platform flags.
        </div>
      )}

      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Tenants & workspaces"
          value={data.totals.tenants}
          icon={<Users className="h-4.5 w-4.5" />}
          delta={`${data.totals.activeTenants} active · ${data.totals.superAdmins} super admins`}
        />
        <MetricCard
          label="Total cultivated"
          value={data.totals.totalAreaHa.toFixed(1)}
          unit="ha"
          icon={<Layers3 className="h-4.5 w-4.5" />}
          delta={`${data.totals.totalFields} fields registered`}
          tone="lime"
        />
        <MetricCard
          label="Platform devices"
          value={data.totals.totalDevices}
          icon={<Radio className="h-4.5 w-4.5" />}
          delta={`${data.totals.simulatedDevices} simulated · ${data.totals.unconfiguredDevices} unconfigured`}
          tone="blue"
        />
        <MetricCard
          label="Observations & intents"
          value={data.totals.totalObservations}
          icon={<Activity className="h-4.5 w-4.5" />}
          delta={`${data.totals.totalIrrigationIntents} irrigation intents`}
          tone="amber"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-7 space-y-3">
          <CardHeader
            title="Crop footprint across all tenants"
            subtitle="Hectares cultivated per crop type"
            action={<StatusPill tone="green">{data.cropBreakdown.length} crops</StatusPill>}
          />
          <div className="h-60">
            {data.cropBreakdown.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.cropBreakdown} margin={{ top: 10, left: -16, right: 8, bottom: 0 }}>
                  <CartesianGrid stroke="rgba(128,150,136,0.18)" strokeDasharray="3 5" vertical={false} />
                  <XAxis dataKey="crop" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "#7a897e" }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "#7a897e" }} />
                  <Tooltip formatter={(value) => [`${Number(value).toFixed(1)} ha`, "Area"]} contentStyle={{ borderRadius: 10 }} />
                  <Bar dataKey="areaHa" fill="#1f6b47" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center rounded-xl border border-dashed border-border text-xs text-muted-foreground">
                No fields registered across tenants yet.
              </div>
            )}
          </div>
        </Card>

        <Card className="lg:col-span-5 space-y-4">
          <CardHeader title="System & service health" subtitle="Server runtime and integration flags" />
          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between rounded-xl bg-background/60 border border-border/60 p-3">
              <span className="inline-flex items-center gap-2 font-medium">
                <Server className="h-4 w-4 text-emerald-600" /> Auth & Data Mode
              </span>
              <StatusPill tone={data.systemHealth.mode === "supabase" ? "green" : "demo"}>{data.systemHealth.mode}</StatusPill>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-background/60 border border-border/60 p-3">
              <span className="inline-flex items-center gap-2 font-medium">
                <Database className="h-4 w-4 text-sky-600" /> Supabase Cloud
              </span>
              <StatusPill tone={data.systemHealth.supabaseConfigured ? "green" : "amber"}>
                {data.systemHealth.supabaseConfigured ? "Configured" : "Local fallback"}
              </StatusPill>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-background/60 border border-border/60 p-3">
              <span className="inline-flex items-center gap-2 font-medium">
                <Cpu className="h-4 w-4 text-amber-600" /> AI Provider
              </span>
              <StatusPill tone={data.systemHealth.aiConfigured ? "green" : "neutral"}>
                {data.systemHealth.aiConfigured ? "Active" : "No API Key"}
              </StatusPill>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-background/60 border border-border/60 p-3">
              <span className="inline-flex items-center gap-2 font-medium">
                <ShieldCheck className="h-4 w-4 text-emerald-600" /> API Uptime
              </span>
              <strong className="font-mono">{data.systemHealth.uptimeSeconds}s</strong>
            </div>
          </div>

          <div className="pt-2 border-t border-border/50 space-y-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">PLAN TIER DISTRIBUTION</div>
            <div className="grid grid-cols-3 gap-2">
              {data.planBreakdown.map((item) => (
                <div key={item.plan} className="rounded-xl bg-background/60 border border-border/60 p-2.5 text-center">
                  <span className="block text-[10px] uppercase font-bold text-muted-foreground">{item.plan}</span>
                  <strong className="font-display text-lg font-extrabold">{item.count}</strong>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>

      <Card className="space-y-3">
        <CardHeader
          title="Recent governance & activity events"
          subtitle="Latest actions recorded across the platform"
          action={
            <Link to="/admin/audit" className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline">
              Full audit log <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          }
        />
        <div className="space-y-2">
          {data.recentLogs.map((log) => (
            <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-background/60 border border-border/60 px-3.5 py-2.5 text-xs">
              <div className="flex items-center gap-2.5 min-w-0">
                <StatusPill tone={log.severity === "critical" ? "danger" : log.severity === "warning" ? "amber" : "green"}>
                  {log.severity}
                </StatusPill>
                <strong className="font-mono text-[11px]">{log.action}</strong>
                <span className="text-muted-foreground truncate">by {log.actorEmail}</span>
              </div>
              <span className="text-[11px] text-muted-foreground">{new Date(log.createdAt).toLocaleString()}</span>
            </div>
          ))}
          {!data.recentLogs.length && <p className="text-xs text-muted-foreground">No audit entries yet.</p>}
        </div>
      </Card>
    </div>
  );
}
