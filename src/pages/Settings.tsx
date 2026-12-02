import { useEffect, useState } from "react";
import {
  Activity,
  Bell,
  Bot,
  Check,
  ChevronRight,
  CircleHelp,
  Crown,
  Database,
  ExternalLink,
  KeyRound,
  Languages,
  LogOut,
  Moon,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Sprout,
  Sun,
  UserRound,
} from "lucide-react";
import { api } from "../api";
import { useFarmData } from "../components/DataStore";
import { Button, Card, DemoNotice, Modal, PageTitle, StatusPill } from "../components/Shared";
import { PLAN_CATALOG, UpgradeModal } from "../components/UpgradeModal";
import { useToast } from "../components/Toast";
import { usePreferences } from "../preferences";
import { Input, SelectInput } from "../components/ui/input";
import { Switch } from "../components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/ui/table";
import { roleLabel, type PlanTier, type Role } from "../lib/rbac";
import { cn } from "@/lib/utils";

export function SettingsPage({
  signOut,
  accountEmail,
  isLocalDemo,
  role = "user",
  currentPlan = "free",
  onPlanUpdated,
}: {
  signOut: () => void;
  accountEmail: string;
  isLocalDemo: boolean;
  role?: Role;
  currentPlan?: PlanTier;
  onPlanUpdated?: (plan: PlanTier) => void;
}) {
  const { language, setLanguage, theme, setTheme, t } = usePreferences();
  const { fields, devices, aiMode, dataMode, refresh } = useFarmData();
  const notify = useToast();
  const [health, setHealth] = useState<{ status: string; mode: string; supabaseStatus?: string; aiMode: "unavailable" | "provider" } | null>(null);
  const [healthError, setHealthError] = useState("");
  const savedName = localStorage.getItem("agronova-display-name");
  const [name, setName] = useState(savedName && savedName !== "Jordan Lee" ? savedName : "Farm Manager");
  const [alertsEnabled, setAlertsEnabled] = useState(localStorage.getItem("agronova-alerts") !== "false");
  const [saved, setSaved] = useState(false);
  const [telegramOpen, setTelegramOpen] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [upgradingTier, setUpgradingTier] = useState<PlanTier | null>(null);

  async function selectPlan(plan: PlanTier) {
    if (plan === currentPlan) return;
    setUpgradingTier(plan);
    try {
      const res = await api.upgradePlan(plan);
      onPlanUpdated?.(res.plan);
      notify(res.message);
    } catch (reason) {
      notify(reason instanceof Error ? reason.message : "Could not update plan.", "error");
    } finally {
      setUpgradingTier(null);
    }
  }

  const storeStatus =
    isLocalDemo || health?.mode === "local-demo"
      ? "Local demo · data.json"
      : health?.mode === "supabase"
        ? "Connected"
        : health?.mode === "invalid-credentials"
          ? "Invalid key or project URL"
          : health?.mode === "supabase-unavailable"
            ? "Supabase unavailable"
            : health?.status === "setup-required"
              ? "Setup required"
              : "Checking";
  const storeStatusTone =
    isLocalDemo || health?.mode === "local-demo"
      ? "demo"
      : health?.mode === "supabase"
        ? "green"
        : health?.status === "setup-required" || health?.mode === "invalid-credentials"
          ? "amber"
          : "neutral";
  const storeDescription = isLocalDemo
    ? `Local server/data.json · ${fields.length} fields · ${devices.length} devices`
    : health?.mode === "supabase"
      ? `Supabase PostgreSQL · ${fields.length} fields · ${devices.length} devices`
      : "Supabase URL, anon key, and database migration required";

  async function checkConnection() {
    setHealthError("");
    try {
      setHealth(await api.health());
    } catch (reason) {
      setHealthError(reason instanceof Error ? reason.message : "API health check failed.");
    }
  }
  useEffect(() => {
    void checkConnection();
  }, []);

  function saveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    localStorage.setItem("agronova-display-name", name.trim());
    localStorage.setItem("agronova-alerts", String(alertsEnabled));
    window.dispatchEvent(new Event("agronova-profile-updated"));
    window.dispatchEvent(new Event("agronova-alerts-updated"));
    setSaved(true);
    notify(t("Display preferences saved in this browser."));
    window.setTimeout(() => setSaved(false), 2200);
  }

  return (
    <div className="space-y-5">
      <PageTitle
        eyebrow="WORKSPACE PREFERENCES"
        title="Settings"
        description="Manage display preferences and review your connected services."
      />
      <DemoNotice>
        {isLocalDemo
          ? "Local demo mode: farm data is read from and saved to server/data.json on this computer. It does not use Supabase sign-in or cloud sync; use only on a trusted machine."
          : "Your account and farm workspace use Supabase when configured. Display name and alert visibility are saved only in this browser."}
      </DemoNotice>

      <div className="grid gap-4 lg:grid-cols-12 items-start">
        <div className="lg:col-span-8 space-y-4">
          <Card className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                <Languages className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold">{t("Language and appearance")}</h2>
                <p className="text-xs text-muted-foreground">{t("Choose the language and color theme for this browser.")}</p>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <label className="space-y-1.5 text-xs font-semibold">
                <span>{t("Interface language")}</span>
                <SelectInput
                  value={language}
                  onChange={(event) => {
                    const value = event.target.value;
                    if (value === "uz" || value === "en" || value === "ru") setLanguage(value);
                  }}
                >
                  <option value="uz">O‘zbekcha</option>
                  <option value="en">English</option>
                  <option value="ru">Русский</option>
                </SelectInput>
              </label>
              <label className="space-y-1.5 text-xs font-semibold">
                <span>{t("Appearance")}</span>
                <SelectInput
                  value={theme}
                  onChange={(event) => {
                    const value = event.target.value;
                    if (value === "light" || value === "dark") setTheme(value);
                  }}
                >
                  <option value="light">{t("Light")}</option>
                  <option value="dark">{t("Dark")}</option>
                </SelectInput>
              </label>
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Sun className="h-3.5 w-3.5 text-amber-500" />
              <Moon className="h-3.5 w-3.5 text-sky-400" />
              <span>{t("Language and theme are applied immediately and saved in this browser.")}</span>
            </div>
          </Card>

          <Card className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                <UserRound className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold">{t("Account & display")}</h2>
                <p className="text-xs text-muted-foreground">
                  {t(isLocalDemo ? "Local demo workspace and display preferences." : "Authenticated account with local display preferences.")}
                </p>
              </div>
            </div>

            <form className="space-y-4" onSubmit={saveProfile}>
              <div className="grid sm:grid-cols-2 gap-3">
                <label className="space-y-1.5 text-xs font-semibold">
                  <span>{t("Display name")}</span>
                  <Input value={name} onChange={(event) => setName(event.target.value)} required maxLength={70} />
                </label>
                <label className="space-y-1.5 text-xs font-semibold">
                  <span>{t(isLocalDemo ? "Workspace mode" : "Signed-in email")}</span>
                  <Input value={accountEmail} type={accountEmail.includes("@") ? "email" : "text"} readOnly />
                </label>
              </div>

              <div className="flex items-center justify-between gap-3 rounded-xl bg-background/60 border border-border/60 p-3.5">
                <div className="flex items-start gap-2.5">
                  <Bell className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
                  <div>
                    <strong className="block text-xs font-bold">{t("In-app alert panel")}</strong>
                    <span className="text-[11px] text-muted-foreground">
                      {t("Show or hide the alert panel. Alerts are not backed by live sensor telemetry.")}
                    </span>
                  </div>
                </div>
                <Switch
                  checked={alertsEnabled}
                  aria-label={t("Toggle in-app farm alerts")}
                  onCheckedChange={setAlertsEnabled}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <span className="text-xs text-muted-foreground">{t("Display preferences are saved in this browser only.")}</span>
                <Button>{saved ? <><Check className="h-4 w-4" /> {t("Saved")}</> : t("Save preferences")}</Button>
              </div>
            </form>
          </Card>

          <Card className="space-y-3">
            <div className="flex items-center gap-3 mb-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/15 text-sky-700 dark:text-sky-300">
                <Database className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold">{t("Data & integrations")}</h2>
                <p className="text-xs text-muted-foreground">{t("Current environment configuration.")}</p>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-3 rounded-xl bg-background/60 border border-border/60 p-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Database className="h-4 w-4 text-emerald-600 shrink-0" />
                  <div className="min-w-0">
                    <strong className="block text-xs font-bold">{t("Farm data store")}</strong>
                    <span className="block text-[11px] text-muted-foreground truncate">{storeDescription}</span>
                  </div>
                </div>
                <StatusPill tone={storeStatusTone}>{storeStatus}</StatusPill>
              </div>

              <div className="flex items-center justify-between gap-3 rounded-xl bg-background/60 border border-border/60 p-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Activity className="h-4 w-4 text-sky-600 shrink-0" />
                  <div className="min-w-0">
                    <strong className="block text-xs font-bold">{t("Open-Meteo weather")}</strong>
                    <span className="block text-[11px] text-muted-foreground truncate">
                      {t("Public regional forecast for selected field coordinates · no API key")}
                    </span>
                  </div>
                </div>
                <StatusPill tone="blue">{t("External API")}</StatusPill>
              </div>

              <div className="flex items-center justify-between gap-3 rounded-xl bg-background/60 border border-border/60 p-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <KeyRound className="h-4 w-4 text-amber-600 shrink-0" />
                  <div className="min-w-0">
                    <strong className="block text-xs font-bold">{t("AI agronomist")}</strong>
                    <span className="block text-[11px] text-muted-foreground truncate">
                      {t(aiMode === "provider" ? "Server-side AI provider configured" : "Unavailable until server-side OPENAI_API_KEY is configured")}
                    </span>
                  </div>
                </div>
                <StatusPill tone={aiMode === "provider" ? "green" : "neutral"}>
                  {t(aiMode === "provider" ? "Provider active" : "Unavailable")}
                </StatusPill>
              </div>
            </div>

            {healthError && <div className="text-xs text-rose-600">API health check failed: {healthError}</div>}

            <div className="flex items-center justify-between gap-3 pt-2 border-t border-border/50 text-xs">
              <span className="text-muted-foreground">
                Imported data status: <strong className="text-foreground">{dataMode}</strong>
              </span>
              <Button variant="outline" onClick={() => void checkConnection()}>
                <RefreshCw className="h-3.5 w-3.5" /> {t("Check API")}
              </Button>
            </div>
          </Card>

          <Card className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold">{t("Security & limitations")}</h2>
                <p className="text-xs text-muted-foreground">{t("Know what is and is not connected.")}</p>
              </div>
            </div>
            <ul className="space-y-2 text-xs text-muted-foreground">
              <li className="flex items-center gap-2"><Check className="h-3.5 w-3.5 text-emerald-600" /> {t("Supabase Auth and row-level security isolate each user workspace.")}</li>
              <li className="flex items-center gap-2"><Check className="h-3.5 w-3.5 text-emerald-600" /> {t("AI provider credentials remain server-side.")}</li>
              <li className="flex items-center gap-2"><CircleHelp className="h-3.5 w-3.5 text-amber-600" /> {t("CSV measurements are user-provided and are not independently validated.")}</li>
              <li className="flex items-center gap-2"><CircleHelp className="h-3.5 w-3.5 text-amber-600" /> {t("No physical sensor, MQTT broker, or irrigation valve is connected.")}</li>
            </ul>
          </Card>
        </div>

        <aside className="lg:col-span-4 space-y-4">
          <Card className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground font-display font-extrabold text-sm">
                AN
              </div>
              <StatusPill tone={role === "super_admin" ? "amber" : "green"}>{roleLabel(role)}</StatusPill>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{t("CURRENT WORKSPACE")}</div>
              <h2 className="font-display text-base font-bold mt-0.5">{t("AgroNova Workspace")}</h2>
              <p className="text-xs text-muted-foreground">{accountEmail || t("Authenticated account")}</p>
            </div>
            <div className="space-y-2 pt-2 border-t border-border/50 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">{t("Fields")}</span>
                <strong>{fields.length}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">{t("Area")}</span>
                <strong>{fields.reduce((sum, field) => sum + field.area, 0).toFixed(1)} ha</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">{t("Registered devices")}</span>
                <strong>{devices.length}</strong>
              </div>
            </div>
            <button
              type="button"
              className="w-full flex items-center justify-between rounded-xl bg-background/60 hover:bg-muted/70 px-3 py-2 text-xs font-semibold text-primary cursor-pointer"
              onClick={() => void refresh()}
            >
              <span>{t("Refresh workspace data")}</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </Card>

          <Card className="space-y-2.5">
            <CircleHelp className="h-5 w-5 text-emerald-600" />
            <h3 className="font-display text-sm font-bold">{t("Need help getting started?")}</h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {t("See the project setup guide for Supabase configuration, local run instructions, and current limitations.")}
            </p>
            <a
              href="/README.md"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline"
            >
              {t("Open project README")} <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </Card>

          <Button
            variant="danger"
            className="w-full"
            onClick={() => {
              signOut();
              notify(t("Signed out."));
            }}
          >
            <LogOut className="h-4 w-4" /> {t("Sign out")}
          </Button>
        </aside>
      </div>

      <Card id="plans" className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold">{t("Plans and premium features")}</h2>
              <p className="text-xs text-muted-foreground">
                Compare Free ($0), Pro ($20/mo), and Ultra ($50/mo) versions or upgrade your workspace.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <StatusPill tone={currentPlan === "ultra" ? "amber" : currentPlan === "pro" ? "green" : "neutral"}>
              {currentPlan.toUpperCase()} · {currentPlan === "ultra" ? "$50/mo" : currentPlan === "pro" ? "$20/mo" : "$0/mo"}
            </StatusPill>
            <Button onClick={() => setUpgradeOpen(true)}>
              <Sparkles className="h-4 w-4" /> {t("Upgrade")}
            </Button>
          </div>
        </div>

        <div className="grid gap-3.5 md:grid-cols-3">
          {PLAN_CATALOG.map((plan) => {
            const isCurrent = plan.id === currentPlan;
            const isPro = plan.id === "pro";
            const isUltra = plan.id === "ultra";
            return (
              <div
                key={plan.id}
                className={cn(
                  "rounded-2xl border p-4 flex flex-col justify-between gap-4 bg-background/60",
                  isPro && "ring-2 ring-emerald-500/45 border-emerald-500/35",
                  isUltra && "ring-1 ring-amber-500/45 border-amber-500/35",
                  !isPro && !isUltra && "border-border/70",
                )}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-display text-base font-extrabold">
                      {isUltra ? (
                        <Crown className="h-4 w-4 text-amber-500" />
                      ) : isPro ? (
                        <Sparkles className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <Sprout className="h-4 w-4 text-muted-foreground" />
                      )}
                      {t(plan.name)}
                    </span>
                    {isCurrent && <StatusPill tone="green">{t("Current plan")}</StatusPill>}
                  </div>
                  <div className="flex items-baseline gap-1">
                    <span className="font-display text-3xl font-extrabold">${plan.priceMonthly}</span>
                    <span className="text-xs text-muted-foreground">/ month</span>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">{plan.tagline}</p>
                  <ul className="space-y-1.5 pt-2 border-t border-border/50 text-xs">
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
                  variant={isCurrent ? "outline" : isPro || isUltra ? "primary" : "outline"}
                  disabled={isCurrent || upgradingTier !== null}
                  className="w-full"
                  onClick={() => void selectPlan(plan.id)}
                >
                  {upgradingTier === plan.id
                    ? "Updating…"
                    : isCurrent
                      ? t("Current plan")
                      : plan.id === "pro"
                        ? `${t("Upgrade to Pro")} · $20`
                        : plan.id === "ultra"
                          ? `${t("Upgrade to Ultra")} · $50`
                          : "Switch to Free · $0"}
                </Button>
              </div>
            );
          })}
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("Feature")}</TableHead>
              <TableHead>{t("Free")} ($0)</TableHead>
              <TableHead>{t("Pro")} ($20/mo)</TableHead>
              <TableHead>{t("Ultra")} ($50/mo)</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell className="font-semibold">Field management and map</TableCell>
              <TableCell>Up to 5 fields</TableCell>
              <TableCell>Up to 40 fields</TableCell>
              <TableCell>Up to 500 fields</TableCell>
            </TableRow>
            <TableRow>
              <TableCell className="font-semibold">Weather forecast</TableCell>
              <TableCell>Included</TableCell>
              <TableCell>Included</TableCell>
              <TableCell>Included</TableCell>
            </TableRow>
            <TableRow>
              <TableCell className="font-semibold">CSV measurements and reports</TableCell>
              <TableCell>Basic</TableCell>
              <TableCell>Advanced</TableCell>
              <TableCell>Advanced + Audit</TableCell>
            </TableRow>
            <TableRow>
              <TableCell className="font-semibold">AI agronomist</TableCell>
              <TableCell>15 queries/day</TableCell>
              <TableCell>200 queries/day</TableCell>
              <TableCell>5,000 queries/day</TableCell>
            </TableRow>
            <TableRow>
              <TableCell className="font-semibold">AI Autopilot & IoT Fleet</TableCell>
              <TableCell>Simulation preview</TableCell>
              <TableCell>Included (30 devices)</TableCell>
              <TableCell>Full Suite (1,000 devices)</TableCell>
            </TableRow>
          </TableBody>
        </Table>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-border/50">
          <div>
            <strong className="block text-xs font-bold">{t("Telegram notifications")}</strong>
            <span className="text-xs text-muted-foreground">{t("Bot messaging is not configured in this MVP.")}</span>
          </div>
          <Button variant="outline" onClick={() => setTelegramOpen(true)}>
            <Send className="h-3.5 w-3.5" /> {t("Connect Telegram bot")}
          </Button>
        </div>
      </Card>

      <UpgradeModal
        open={upgradeOpen}
        currentPlan={currentPlan}
        onClose={() => setUpgradeOpen(false)}
        onPlanChanged={(plan) => onPlanUpdated?.(plan)}
      />

      {telegramOpen && (
        <Modal title="Telegram bot setup" eyebrow="INTEGRATION STATUS" onClose={() => setTelegramOpen(false)}>
          <div className="space-y-3 text-xs">
            <div className="rounded-xl bg-amber-500/12 border border-amber-500/25 p-3 text-amber-800 dark:text-amber-300">
              {t("Telegram messages cannot be sent yet: the server-side bot integration is not implemented or configured.")}
            </div>
            <p className="text-muted-foreground leading-relaxed">
              {t("A real connection needs a Telegram bot, a server-only bot token, a notification endpoint, and an authorized chat. Do not put bot tokens in frontend settings or share them in chat.")}
            </p>
            <a
              href="https://t.me/BotFather"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 font-bold text-primary hover:underline"
            >
              {t("Open BotFather")} <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </Modal>
      )}
    </div>
  );
}
