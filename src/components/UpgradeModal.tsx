import { useState } from "react";
import { Check, Crown, Sparkles, Sprout } from "lucide-react";
import { api } from "@/api";
import type { PlanTier } from "@/lib/rbac";
import { Modal, StatusPill } from "./Shared";
import { Button } from "./ui/button";
import { useToast } from "./Toast";
import { usePreferences } from "@/preferences";
import { cn } from "@/lib/utils";

export const PLAN_CATALOG: {
  id: PlanTier;
  name: string;
  priceMonthly: number;
  tagline: string;
  features: string[];
  badge?: string;
}[] = [
  {
    id: "free",
    name: "Free",
    priceMonthly: 0,
    tagline: "Essential GIS mapping, weather outlook & CSV tools.",
    features: [
      "Up to 5 fields & custom zones",
      "OpenStreetMap GPS pinning & search",
      "7-day Open-Meteo weather & soil model",
      "Basic CSV import & report export",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    priceMonthly: 20,
    badge: "Popular",
    tagline: "AI Agronomist, irrigation calculator & resource savings.",
    features: [
      "Up to 40 fields & 30 devices",
      "AI Agronomist field copilot (200/day)",
      "Weather-linked irrigation & Autopilot sim",
      "Water & UZS financial savings analytics",
    ],
  },
  {
    id: "ultra",
    name: "Ultra",
    priceMonthly: 50,
    badge: "Full Suite",
    tagline: "Large-scale telemetry, RBAC governance & priority limits.",
    features: [
      "Up to 500 fields & 1,000 device slots",
      "5,000 AI Agronomist queries/day",
      "AI Autopilot + Telegram alerts readiness",
      "Multi-tenant RBAC & full audit trail",
    ],
  },
];

export function UpgradeModal({
  open,
  currentPlan,
  onClose,
  onPlanChanged,
}: {
  open: boolean;
  currentPlan: PlanTier;
  onClose: () => void;
  onPlanChanged: (plan: PlanTier) => void;
}) {
  const { t } = usePreferences();
  const notify = useToast();
  const [savingTier, setSavingTier] = useState<PlanTier | null>(null);

  if (!open) return null;

  async function selectPlan(plan: PlanTier) {
    if (plan === currentPlan) return;
    setSavingTier(plan);
    try {
      const res = await api.upgradePlan(plan);
      onPlanChanged(res.plan);
      notify(res.message);
      onClose();
    } catch (reason) {
      notify(reason instanceof Error ? reason.message : "Could not update plan.", "error");
    } finally {
      setSavingTier(null);
    }
  }

  return (
    <Modal title={t("Upgrade your AgroNova plan")} eyebrow="WORKSPACE PLANS" size="wide" onClose={onClose}>
      <div className="space-y-4">
        <p className="text-xs text-muted-foreground leading-relaxed">
          {t("Compare Free ($0), Pro ($20/mo), and Ultra ($50/mo) tiers. Switching updates your active workspace plan immediately.")}
        </p>

        <div className="grid gap-3.5 md:grid-cols-3">
          {PLAN_CATALOG.map((plan) => {
            const isCurrent = plan.id === currentPlan;
            const isPro = plan.id === "pro";
            const isUltra = plan.id === "ultra";
            return (
              <div
                key={plan.id}
                className={cn(
                  "rounded-2xl border p-4 flex flex-col justify-between gap-4 bg-background/60 transition-all",
                  isPro && "ring-2 ring-emerald-500/50 border-emerald-500/40",
                  isUltra && "ring-1 ring-amber-500/45 border-amber-500/35",
                  !isPro && !isUltra && "border-border/70",
                )}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-1.5 font-display text-base font-extrabold">
                      {isUltra ? (
                        <Crown className="h-4 w-4 text-amber-500" />
                      ) : isPro ? (
                        <Sparkles className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <Sprout className="h-4 w-4 text-muted-foreground" />
                      )}
                      <span>{t(plan.name)}</span>
                    </div>
                    {isCurrent ? (
                      <StatusPill tone="green">{t("Current plan")}</StatusPill>
                    ) : plan.badge ? (
                      <StatusPill tone={isUltra ? "amber" : "demo"}>{plan.badge}</StatusPill>
                    ) : null}
                  </div>

                  <div className="flex items-baseline gap-1">
                    <span className="font-display text-3xl font-extrabold">${plan.priceMonthly}</span>
                    <span className="text-xs text-muted-foreground">/ mo</span>
                  </div>

                  <p className="text-[11px] text-muted-foreground leading-relaxed">{plan.tagline}</p>

                  <ul className="space-y-1.5 pt-2 border-t border-border/50 text-[11px]">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-1.5">
                        <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Button
                  type="button"
                  variant={isCurrent ? "outline" : isPro || isUltra ? "default" : "outline"}
                  disabled={isCurrent || savingTier !== null}
                  className="w-full h-9 text-xs"
                  onClick={() => void selectPlan(plan.id)}
                >
                  {savingTier === plan.id
                    ? "Updating…"
                    : isCurrent
                      ? t("Current plan")
                      : plan.id === "pro"
                        ? t("Upgrade to Pro")
                        : plan.id === "ultra"
                          ? t("Upgrade to Ultra")
                          : "Switch to Free"}
                </Button>
              </div>
            );
          })}
        </div>
      </div>
    </Modal>
  );
}
