import { useEffect, useState } from "react";
import { ArrowDownToLine, RefreshCw, Search } from "lucide-react";
import { api } from "@/api";
import type { PlatformAuditLog } from "@/types";
import { Button, Card, CardHeader, EmptyState, PageLoader, PageTitle, StatusPill } from "@/components/Shared";
import { Input, SelectInput } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/components/Toast";

export function AdminAudit() {
  const [logs, setLogs] = useState<PlatformAuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [severity, setSeverity] = useState("all");
  const [query, setQuery] = useState("");
  const notify = useToast();

  async function load() {
    setLoading(true);
    try {
      const res = await api.admin.audit({ severity, q: query });
      setLogs(res.logs);
    } catch (reason) {
      notify(reason instanceof Error ? reason.message : "Could not load audit logs.", "error");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [severity]);

  function exportCsv() {
    const header = ["id", "timestamp", "actor_email", "actor_role", "action", "target_type", "target_id", "severity", "metadata"];
    const rows = logs.map((l) => [
      l.id,
      l.createdAt,
      l.actorEmail,
      l.actorRole,
      l.action,
      l.targetType,
      l.targetId,
      l.severity,
      JSON.stringify(l.metadata),
    ]);
    const csv = [header, ...rows].map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `agronova-audit-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    notify("Audit log CSV exported.");
  }

  return (
    <div className="space-y-5">
      <PageTitle
        eyebrow="SECURITY & COMPLIANCE"
        title="Audit logs"
        description="Chronological log of RBAC mutations, tenant updates, field changes, and irrigation intents."
        action={
          <>
            <Button variant="outline" onClick={() => void load()}>
              <RefreshCw className="h-4 w-4" /> Refresh
            </Button>
            <Button onClick={exportCsv} disabled={!logs.length}>
              <ArrowDownToLine className="h-4 w-4" /> Export CSV
            </Button>
          </>
        }
      />

      <Card className="space-y-4">
        <CardHeader title="Event stream" subtitle={`${logs.length} matching records`} />

        <div className="flex flex-col sm:flex-row gap-2">
          <form
            className="relative flex-1 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void load();
            }}
          >
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-3" />
              <Input
                className="pl-9"
                placeholder="Search action, actor email, target…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <Button type="submit" variant="outline">
              Filter
            </Button>
          </form>

          <SelectInput className="sm:w-40" value={severity} onChange={(e) => setSeverity(e.target.value)} aria-label="Filter severity">
            <option value="all">All severities</option>
            <option value="info">Info</option>
            <option value="warning">Warning</option>
            <option value="critical">Critical</option>
          </SelectInput>
        </div>

        {loading ? (
          <PageLoader label="Loading audit stream…" />
        ) : logs.length ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Severity</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Actor</TableHead>
                <TableHead>Target</TableHead>
                <TableHead>Timestamp</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {logs.map((log) => (
                <TableRow key={log.id}>
                  <TableCell>
                    <StatusPill tone={log.severity === "critical" ? "danger" : log.severity === "warning" ? "amber" : "green"}>
                      {log.severity}
                    </StatusPill>
                  </TableCell>
                  <TableCell>
                    <strong className="font-mono text-[11px] block">{log.action}</strong>
                    <span className="text-[10px] text-muted-foreground font-mono truncate max-w-xs block">
                      {JSON.stringify(log.metadata)}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="block font-semibold">{log.actorEmail}</span>
                    <span className="text-[10px] uppercase font-bold text-muted-foreground">{log.actorRole}</span>
                  </TableCell>
                  <TableCell className="font-mono text-[11px]">
                    {log.targetType} {log.targetId ? `· ${log.targetId}` : ""}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{new Date(log.createdAt).toLocaleString()}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <EmptyState title="No audit events" description="No events match your current filters." />
        )}
      </Card>
    </div>
  );
}
