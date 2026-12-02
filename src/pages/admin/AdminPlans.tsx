import { useEffect, useState } from "react";
import { Check, Save, SlidersHorizontal, Sparkles } from "lucide-react";
import { api } from "@/api";
import type { PlatformPlansState } from "@/types";
import type { PlanTier } from "@/lib/rbac";
import { Button, Card, CardHeader, PageLoader, PageTitle } from "@/components/Shared";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/Toast";

export function AdminPlans() {
  const [config, setConfig] = useState<PlatformPlansState | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const notify = useToast();

  useEffect(() => {
    api.admin
      .plans()
      .then(setConfig)
      .catch((err) => notify(err instanceof Error ? err.message : "Could not load platform settings.", "error"))
      .finally(() => setLoading(false));
  }, [notify]);

  async function save() {
    if (!config) return;
    setSaving(true);
    try {
      const updated = await api.admin.updatePlans(config);
      setConfig(updated);
      setSaved(true);
      notify("Platform plans and feature flags saved.");
      window.setTimeout(() => setSaved(false), 2000);
    } catch (reason) {
      notify(reason instanceof Error ? reason.message : "Failed to save settings.", "error");
    } finally {
      setSaving(false);
    }
  }

  if (loading || !config) return <PageLoader label="Loading plans & feature flags…" />;

  const flagRows: { key: keyof PlatformPlansState["featureFlags"]; title: string; desc: string }[] = [
    {
      key: "aiAssistantEnabled",
      title: "AI Agronomist Assistant",
      desc: "Allow tenants to query the server-side AI agronomist endpoint.",
    },
    {
      key: "csvImportEnabled",
      title: "CSV Observation Import",
      desc: "Allow farm managers to upload measured CSV field observation batches.",
    },
    {
      key: "telegramAlertsEnabled",
      title: "Telegram Bot Notifications",
      desc: "Enable outbound Telegram alerting when a bot token is configured on the server.",
    },
    {
      key: "maintenanceMode",
      title: "Platform Maintenance Banner",
      desc: "Display a global maintenance warning across health checks and admin overview.",
    },
  ];

  return (
    <div className="space-y-5">
      <PageTitle
        eyebrow="SAAS GOVERNANCE"
        title="Plans & flags"
        description="Configure global feature switches and per-tier workspace quotas."
        action={
          <Button disabled={saving} onClick={() => void save()}>
            {saved ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />}
            {saving ? "Saving…" : saved ? "Saved" : "Save governance config"}
          </Button>
        }
      />

      <Card className="space-y-4">
        <CardHeader title="Global feature flags" subtitle="Runtime switches applied immediately across API endpoints" />
        <div className="grid gap-3 md:grid-cols-2">
          {flagRows.map((item) => (
            <div
              key={item.key}
              className="flex items-center justify-between gap-3 rounded-2xl bg-background/60 border border-border/60 p-4"
            >
              <div>
                <strong className="block text-xs font-bold">{item.title}</strong>
                <span className="text-[11px] text-muted-foreground">{item.desc}</span>
              </div>
              <Switch
                checked={config.featureFlags[item.key]}
                onCheckedChange={(checked) =>
                  setConfig({
                    ...config,
                    featureFlags: { ...config.featureFlags, [item.key]: checked },
                  })
                }
              />
            </div>
          ))}
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        {(["free", "pro", "ultra"] as PlanTier[]).map((tier) => {
          const plan = config.plans[tier];
          return (
            <Card key={tier} className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                    {tier === "ultra" ? <Sparkles className="h-4 w-4" /> : <SlidersHorizontal className="h-4 w-4" />}
                  </span>
                  <h2 className="font-display text-base font-extrabold capitalize">{tier} Tier</h2>
                </div>
                <span className="font-display text-sm font-bold text-primary">${plan.priceMonthlyUsd}/mo</span>
              </div>

              <div className="space-y-3 text-xs">
                <label className="block space-y-1 font-semibold">
                  <span>Monthly Price (USD)</span>
                  <Input
                    type="number"
                    min={0}
                    value={plan.priceMonthlyUsd}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        plans: { ...config.plans, [tier]: { ...plan, priceMonthlyUsd: Number(e.target.value) } },
                      })
                    }
                  />
                </label>
                <label className="block space-y-1 font-semibold">
                  <span>Max Fields</span>
                  <Input
                    type="number"
                    min={1}
                    value={plan.maxFields}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        plans: { ...config.plans, [tier]: { ...plan, maxFields: Number(e.target.value) } },
                      })
                    }
                  />
                </label>
                <label className="block space-y-1 font-semibold">
                  <span>Max IoT Devices</span>
                  <Input
                    type="number"
                    min={0}
                    value={plan.maxDevices}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        plans: { ...config.plans, [tier]: { ...plan, maxDevices: Number(e.target.value) } },
                      })
                    }
                  />
                </label>
                <label className="block space-y-1 font-semibold">
                  <span>AI Queries / Day</span>
                  <Input
                    type="number"
                    min={0}
                    value={plan.aiQueriesPerDay}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        plans: { ...config.plans, [tier]: { ...plan, aiQueriesPerDay: Number(e.target.value) } },
                      })
                    }
                  />
                </label>
                <div className="flex items-center justify-between pt-2 border-t border-border/50">
                  <span className="font-semibold">Autopilot Access</span>
                  <Switch
                    checked={plan.autopilotAccess}
                    onCheckedChange={(checked) =>
                      setConfig({
                        ...config,
                        plans: { ...config.plans, [tier]: { ...plan, autopilotAccess: checked } },
                      })
                    }
                  />
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
