import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { Link, Navigate, NavLink, Outlet, Route, Routes, useLocation } from "react-router-dom";
import {
  Bell,
  Bot,
  ChartNoAxesCombined,
  CircleHelp,
  CloudSun,
  Droplets,
  FileSpreadsheet,
  Gauge,
  LayoutDashboard,
  LockKeyhole,
  LogOut,
  MapPinned,
  Menu,
  Radio,
  Settings,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Users,
  X,
} from "lucide-react";
import type { Session } from "@supabase/supabase-js";
import { api, clearLocalDemoSession, restoreLocalDemoSession, setSessionToken } from "./api";
import { DataProvider, useFarmData } from "./components/DataStore";
import { useToast } from "./components/Toast";
import { PageLoader, StatusPill } from "./components/Shared";
import { BrandLockup, LanguagePill, ThemeSwitchPill } from "./components/ThemeControls";
import { UpgradeModal } from "./components/UpgradeModal";
import { Button } from "./components/ui/button";
import { supabase, supabaseConfigured } from "./supabase";
import { Landing } from "./pages/Landing";
import { Login } from "./pages/Login";
import { usePreferences } from "./preferences";
import { hasAnyRole, roleLabel, type PlanTier, type Role } from "./lib/rbac";
import type { AuthProfile } from "./types";
import { cn } from "@/lib/utils";

const Dashboard = lazy(() => import("./pages/Dashboard").then((module) => ({ default: module.Dashboard })));
const Fields = lazy(() => import("./pages/Fields").then((module) => ({ default: module.Fields })));
const Monitoring = lazy(() => import("./pages/Monitoring").then((module) => ({ default: module.Monitoring })));
const Irrigation = lazy(() => import("./pages/Irrigation").then((module) => ({ default: module.Irrigation })));
const Weather = lazy(() => import("./pages/Weather").then((module) => ({ default: module.Weather })));
const Agronomist = lazy(() => import("./pages/Agronomist").then((module) => ({ default: module.Agronomist })));
const Analytics = lazy(() => import("./pages/Analytics").then((module) => ({ default: module.Analytics })));
const SettingsPage = lazy(() => import("./pages/Settings").then((module) => ({ default: module.SettingsPage })));

const AdminOverview = lazy(() => import("./pages/admin/AdminOverview").then((module) => ({ default: module.AdminOverview })));
const AdminUsers = lazy(() => import("./pages/admin/AdminUsers").then((module) => ({ default: module.AdminUsers })));
const AdminTelemetry = lazy(() => import("./pages/admin/AdminTelemetry").then((module) => ({ default: module.AdminTelemetry })));
const AdminPlans = lazy(() => import("./pages/admin/AdminPlans").then((module) => ({ default: module.AdminPlans })));
const AdminAudit = lazy(() => import("./pages/admin/AdminAudit").then((module) => ({ default: module.AdminAudit })));

const userNavigation = [
  { label: "Overview", to: "/app/dashboard", icon: Gauge, group: "FARM" },
  { label: "Fields & zones", to: "/app/fields", icon: MapPinned, group: "FARM" },
  { label: "Live monitoring", to: "/app/monitoring", icon: Radio, group: "OPERATIONS" },
  { label: "Irrigation", to: "/app/irrigation", icon: Droplets, group: "OPERATIONS" },
  { label: "Weather", to: "/app/weather", icon: CloudSun, group: "INSIGHTS" },
  { label: "AI agronomist", to: "/app/agronomist", icon: Bot, group: "INSIGHTS" },
  { label: "Analytics & reports", to: "/app/analytics", icon: ChartNoAxesCombined, group: "INSIGHTS" },
];

const adminNavigation = [
  { label: "Platform overview", to: "/admin/overview", icon: LayoutDashboard, group: "PLATFORM" },
  { label: "Users & RBAC", to: "/admin/users", icon: Users, group: "PLATFORM" },
  { label: "Global telemetry", to: "/admin/telemetry", icon: Radio, group: "GOVERNANCE" },
  { label: "Plans & flags", to: "/admin/plans", icon: SlidersHorizontal, group: "GOVERNANCE" },
  { label: "Audit logs", to: "/admin/audit", icon: FileSpreadsheet, group: "GOVERNANCE" },
];

export function App() {
  const [session, setSession] = useState<Session | "demo" | null>(null);
  const [authProfile, setAuthProfile] = useState<AuthProfile | null>(null);
  const [profileError, setProfileError] = useState("");
  const [profileReady, setProfileReady] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const location = useLocation();

  async function hydrateProfile(nextSession: Session | "demo" | null) {
    if (!nextSession) {
      setAuthProfile(null);
      setProfileError("");
      setProfileReady(true);
      return;
    }
    setProfileReady(false);
    setProfileError("");
    try {
      const profile = await api.authMe();
      setAuthProfile(profile);
    } catch (reason) {
      setAuthProfile(null);
      setProfileError(reason instanceof Error ? reason.message : "Could not verify account permissions.");
    } finally {
      setProfileReady(true);
    }
  }

  useEffect(() => {
    let active = true;

    async function init() {
      if (!supabase) {
        if (restoreLocalDemoSession()) {
          setSession("demo");
          await hydrateProfile("demo");
        }
        if (active) setAuthReady(true);
        return;
      }

      const { data, error } = await supabase.auth.getSession();
      if (!active) return;
      if (error) console.error("Could not restore the Supabase session:", error.message);

      if (data.session) {
        setSession(data.session);
        setSessionToken(data.session.access_token);
        await hydrateProfile(data.session);
      } else if (restoreLocalDemoSession()) {
        setSession("demo");
        await hydrateProfile("demo");
      } else {
        setSession(null);
        setSessionToken("");
        setAuthProfile(null);
      }
      if (active) setAuthReady(true);
    }

    void init();

    const subscription = supabase?.auth.onAuthStateChange((_event, nextSession) => {
      if (nextSession) {
        setSession(nextSession);
        setSessionToken(nextSession.access_token);
        void hydrateProfile(nextSession);
      } else if (restoreLocalDemoSession()) {
        setSession("demo");
        void hydrateProfile("demo");
      } else {
        setSession(null);
        setSessionToken("");
        setAuthProfile(null);
      }
      setAuthReady(true);
    }).data.subscription;

    const expireSession = () => {
      clearLocalDemoSession();
      setSession(null);
      setAuthProfile(null);
      setSessionToken("");
      if (supabase) void supabase.auth.signOut();
    };
    window.addEventListener("agronova-session-expired", expireSession);

    return () => {
      active = false;
      subscription?.unsubscribe();
      window.removeEventListener("agronova-session-expired", expireSession);
    };
  }, []);

  function signOut() {
    const wasDemo = session === "demo";
    clearLocalDemoSession();
    setSessionToken("");
    setSession(null);
    setAuthProfile(null);
    if (!wasDemo) void supabase?.auth.signOut();
  }

  function handleSignIn(nextSession: Session | "demo", profile?: AuthProfile | null) {
    setSession(nextSession);
    if (profile) {
      setAuthProfile(profile);
      setProfileError("");
      setProfileReady(true);
    } else {
      void hydrateProfile(nextSession);
    }
  }

  if (!authReady) {
    return (
      <div className="ambient-canvas min-h-screen flex items-center justify-center">
        <PageLoader />
      </div>
    );
  }

  const effectiveRole: Role = authProfile?.role || "user";
  const effectivePlan: PlanTier = authProfile?.plan || "free";
  const defaultAuthRoute = effectiveRole === "super_admin" ? "/admin/overview" : "/app/dashboard";

  function handlePlanUpdated(plan: PlanTier) {
    setAuthProfile((prev) => (prev ? { ...prev, plan } : prev));
  }

  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={session ? <Navigate to={defaultAuthRoute} replace /> : <Login onSignIn={handleSignIn} />} />

      {/* User Farm Cabinet */}
      <Route
        path="/app"
        element={
          session ? (
            <DataProvider>
              <AppShell
                signOut={signOut}
                isLocalDemo={session === "demo"}
                authProfile={authProfile}
                onPlanUpdated={handlePlanUpdated}
              />
            </DataProvider>
          ) : (
            <Navigate to="/login" state={{ from: location.pathname }} replace />
          )
        }
      >
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<Suspense fallback={<PageLoader />}><Dashboard /></Suspense>} />
        <Route path="fields" element={<Suspense fallback={<PageLoader />}><Fields /></Suspense>} />
        <Route path="monitoring" element={<Suspense fallback={<PageLoader />}><Monitoring /></Suspense>} />
        <Route path="irrigation" element={<Suspense fallback={<PageLoader />}><Irrigation /></Suspense>} />
        <Route path="weather" element={<Suspense fallback={<PageLoader />}><Weather /></Suspense>} />
        <Route path="agronomist" element={<Suspense fallback={<PageLoader />}><Agronomist /></Suspense>} />
        <Route path="analytics" element={<Suspense fallback={<PageLoader />}><Analytics /></Suspense>} />
        <Route
          path="settings"
          element={
            <Suspense fallback={<PageLoader />}>
              <SettingsPage
                signOut={signOut}
                accountEmail={session === "demo" ? authProfile?.user.email || "Local demo workspace" : session?.user.email || ""}
                isLocalDemo={session === "demo"}
                role={effectiveRole}
                currentPlan={effectivePlan}
                onPlanUpdated={handlePlanUpdated}
              />
            </Suspense>
          }
        />
      </Route>

      {/* Super Admin Cabinet (RBAC Protected) */}
      <Route
        path="/admin"
        element={
          session ? (
            <RequireRole
              role={authProfile?.role}
              ready={profileReady}
              error={profileError}
              onRetry={() => void hydrateProfile(session)}
              allowedRoles={["super_admin"]}
            >
              <AdminShell signOut={signOut} authProfile={authProfile!} isLocalDemo={session === "demo"} />
            </RequireRole>
          ) : (
            <Navigate to="/login" state={{ from: location.pathname }} replace />
          )
        }
      >
        <Route index element={<Navigate to="overview" replace />} />
        <Route path="overview" element={<Suspense fallback={<PageLoader />}><AdminOverview /></Suspense>} />
        <Route
          path="users"
          element={
            <Suspense fallback={<PageLoader />}>
              <AdminUsers currentUserId={authProfile?.user.id || ""} />
            </Suspense>
          }
        />
        <Route path="telemetry" element={<Suspense fallback={<PageLoader />}><AdminTelemetry /></Suspense>} />
        <Route path="plans" element={<Suspense fallback={<PageLoader />}><AdminPlans /></Suspense>} />
        <Route path="audit" element={<Suspense fallback={<PageLoader />}><AdminAudit /></Suspense>} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function RequireRole({
  role,
  ready,
  error,
  onRetry,
  allowedRoles,
  children,
}: {
  role: Role | undefined;
  ready: boolean;
  error?: string;
  onRetry?: () => void;
  allowedRoles: readonly Role[];
  children: ReactNode;
}) {
  const { t } = usePreferences();

  if (!ready) {
    return (
      <div className="ambient-canvas min-h-screen flex items-center justify-center">
        <PageLoader label="Verifying RBAC permissions…" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="ambient-canvas min-h-screen flex items-center justify-center p-4">
        <div className="liquid-glass max-w-md w-full rounded-3xl p-8 text-center space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600 border border-amber-500/25">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <h1 className="font-display text-xl font-extrabold">Could not verify role permissions</h1>
          <p className="text-xs text-muted-foreground">{error}</p>
          <div className="flex justify-center gap-2 pt-2">
            {onRetry && (
              <Button variant="outline" onClick={onRetry}>
                Retry
              </Button>
            )}
            <Button asChild>
              <Link to="/app/dashboard">{t("Return to Farm Cabinet")}</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (!hasAnyRole(role, allowedRoles)) {
    return (
      <div className="ambient-canvas min-h-screen flex items-center justify-center p-4">
        <div className="liquid-glass max-w-md w-full rounded-3xl p-8 text-center space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-600 border border-rose-500/25">
            <LockKeyhole className="h-7 w-7" />
          </div>
          <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-rose-600 dark:text-rose-400">
            403 · {t("Role-Based Access Control")}
          </div>
          <h1 className="font-display text-2xl font-extrabold">{t("Access Denied")}</h1>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {t("You do not have Super Admin permissions to view this console.")} (Current role:{" "}
            <strong className="text-foreground">{role || "user"}</strong>)
          </p>
          <div className="pt-2">
            <Button asChild>
              <Link to="/app/dashboard">{t("Return to Farm Cabinet")}</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

function AppShell({
  signOut,
  isLocalDemo,
  authProfile,
  onPlanUpdated,
}: {
  signOut: () => void;
  isLocalDemo: boolean;
  authProfile: AuthProfile | null;
  onPlanUpdated: (plan: PlanTier) => void;
}) {
  const { t } = usePreferences();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const currentPlan: PlanTier = authProfile?.plan || "free";
  const [profileName, setProfileName] = useState(() => {
    const savedName = localStorage.getItem("agronova-display-name");
    return savedName && savedName !== "Jordan Lee" ? savedName : authProfile?.user.displayName || "Farm Manager";
  });
  const [alertsEnabled, setAlertsEnabled] = useState(localStorage.getItem("agronova-alerts") !== "false");
  const location = useLocation();
  const { fields } = useFarmData();
  const notify = useToast();
  const active = userNavigation.find((item) => location.pathname === item.to);
  const userInitials =
    profileName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "FM";
  const isSuperAdmin = authProfile?.role === "super_admin";

  useEffect(() => {
    const syncProfile = () => {
      const savedName = localStorage.getItem("agronova-display-name");
      setProfileName(savedName && savedName !== "Jordan Lee" ? savedName : authProfile?.user.displayName || "Farm Manager");
    };
    syncProfile();
    const syncAlerts = () => {
      const enabled = localStorage.getItem("agronova-alerts") !== "false";
      setAlertsEnabled(enabled);
      if (!enabled) setAlertsOpen(false);
    };
    window.addEventListener("agronova-profile-updated", syncProfile);
    window.addEventListener("agronova-alerts-updated", syncAlerts);
    return () => {
      window.removeEventListener("agronova-profile-updated", syncProfile);
      window.removeEventListener("agronova-alerts-updated", syncAlerts);
    };
  }, [authProfile?.user.displayName]);

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between gap-4">
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <BrandLockup to="/app/dashboard" />
          <button
            type="button"
            className="md:hidden rounded-lg p-1.5 text-muted-foreground hover:bg-muted cursor-pointer"
            aria-label={t("Close navigation")}
            onClick={() => setMobileOpen(false)}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="rounded-2xl bg-background/60 border border-border/60 p-3 flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary text-primary-foreground text-xs font-extrabold shrink-0">
            AN
          </div>
          <div className="min-w-0 flex-1">
            <strong className="block text-xs font-bold truncate">{t("AgroNova Workspace")}</strong>
            <span className="block text-[10px] text-muted-foreground truncate">
              {isLocalDemo ? t("Local demo · data.json") : t("Farm workspace")}
            </span>
          </div>
        </div>

        {isSuperAdmin && (
          <Link
            to="/admin/overview"
            onClick={() => setMobileOpen(false)}
            className="flex items-center justify-between gap-2 rounded-2xl border border-amber-500/35 bg-amber-500/12 px-3 py-2 text-xs font-bold text-amber-800 dark:text-amber-300 hover:bg-amber-500/20 transition-colors"
          >
            <span className="inline-flex items-center gap-2">
              <ShieldCheck className="h-4 w-4" /> {t("Open Super Admin")}
            </span>
            <span>→</span>
          </Link>
        )}

        <nav className="space-y-4" aria-label="Main navigation">
          {["FARM", "OPERATIONS", "INSIGHTS"].map((group) => (
            <div key={group} className="space-y-1">
              <div className="px-2.5 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground/80">
                {t(group)}
              </div>
              {userNavigation
                .filter((item) => item.group === group)
                .map(({ label, to, icon: Icon }) => (
                  <NavLink
                    key={to}
                    to={to}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        "flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition-all",
                        isActive
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : "text-muted-foreground hover:bg-emerald-500/10 hover:text-foreground",
                      )
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{t(label)}</span>
                  </NavLink>
                ))}
            </div>
          ))}
        </nav>
      </div>

      <div className="space-y-2.5 pt-3 border-t border-border/60">
        <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/10 p-3 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-foreground capitalize">{currentPlan} Plan</span>
            <span className="font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
              {currentPlan === "ultra" ? "$50/mo" : currentPlan === "pro" ? "$20/mo" : "$0/mo"}
            </span>
          </div>
          <Button
            type="button"
            size="sm"
            variant={currentPlan === "ultra" ? "outline" : "default"}
            className="w-full h-8 text-xs"
            onClick={() => {
              setMobileOpen(false);
              setUpgradeOpen(true);
            }}
          >
            <Sparkles className="h-3.5 w-3.5" />
            {currentPlan === "ultra" ? t("Manage plan") : t("Upgrade")}
          </Button>
        </div>

        <div className="rounded-xl bg-background/55 border border-border/60 p-2.5 flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600 shrink-0">
            <Sun className="h-3.5 w-3.5" />
          </div>
          <div className="min-w-0">
            <strong className="block text-[11px] font-bold">{t("Registered crops")}</strong>
            <span className="block text-[10px] text-muted-foreground truncate">
              {fields.length ? Array.from(new Set(fields.map((field) => field.crop))).join(", ") : t("No crops added")}
            </span>
          </div>
        </div>

        <NavLink
          to="/app/settings"
          onClick={() => setMobileOpen(false)}
          className={({ isActive }) =>
            cn(
              "flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition-all",
              isActive
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:bg-emerald-500/10 hover:text-foreground",
            )
          }
        >
          <Settings className="h-4 w-4" />
          <span>{t("Settings")}</span>
        </NavLink>

        <div className="flex items-center gap-2.5 rounded-2xl bg-background/55 border border-border/60 p-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-extrabold shrink-0">
            {userInitials}
          </div>
          <div className="flex-1 min-w-0">
            <strong className="block text-xs font-bold truncate">{profileName}</strong>
            <span className="block text-[10px] text-muted-foreground truncate">
              {roleLabel(authProfile?.role || "user")}
            </span>
          </div>
          <button
            type="button"
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-rose-500/12 hover:text-rose-600 cursor-pointer"
            aria-label={t("Sign out")}
            title={t("Sign out")}
            onClick={() => {
              signOut();
              notify(t("Signed out."));
            }}
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="ambient-canvas min-h-screen flex">
      {mobileOpen && (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-xs md:hidden"
          aria-label={t("Close navigation")}
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={cn(
          "liquid-glass-strong fixed inset-y-3 left-3 z-50 w-64 rounded-3xl p-4 transition-transform duration-200 md:sticky md:top-3 md:h-[calc(100vh-1.5rem)] md:ml-3 md:my-3 md:translate-x-0 overflow-y-auto shrink-0",
          mobileOpen ? "translate-x-0" : "-translate-x-[115%]",
        )}
      >
        {sidebarContent}
      </aside>

      <div className="flex-1 min-w-0 flex flex-col p-3 sm:p-4 lg:p-5 pb-24 md:pb-5 gap-4">
        <header className="liquid-glass rounded-2xl px-4 py-2.5 flex items-center justify-between gap-3 relative z-30">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              className="md:hidden rounded-xl p-1.5 text-muted-foreground hover:bg-muted cursor-pointer"
              aria-label={t("Open navigation")}
              onClick={() => setMobileOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-xs truncate">
              <span className="text-muted-foreground hidden sm:inline">{t("AgroNova Workspace")}</span>
              <span className="text-muted-foreground hidden sm:inline">/</span>
              <strong className="font-display font-bold truncate">{t(active?.label || "Settings")}</strong>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant={currentPlan === "ultra" ? "outline" : "default"}
              className="h-8 px-3 text-xs rounded-full"
              onClick={() => setUpgradeOpen(true)}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{t("Upgrade")}</span>
            </Button>
            <div className="hidden md:block">
              <StatusPill tone={isLocalDemo ? "demo" : supabaseConfigured ? "green" : "amber"}>
                {isLocalDemo ? "Local demo" : supabaseConfigured ? "Cloud workspace" : "Setup required"}
              </StatusPill>
            </div>
            <LanguagePill className="hidden sm:inline-flex" />
            <ThemeSwitchPill />
            <div className="relative">
              {alertsEnabled && (
                <button
                  type="button"
                  className="liquid-glass-subtle flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:text-foreground cursor-pointer"
                  aria-label={t("View alerts")}
                  onClick={() => setAlertsOpen((value) => !value)}
                >
                  <Bell className="h-4 w-4" />
                </button>
              )}
              {alertsOpen && (
                <div className="liquid-glass-strong absolute right-0 mt-2 w-72 rounded-2xl p-4 shadow-2xl z-50 space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <strong>{t("Farm alerts")}</strong>
                    <button
                      type="button"
                      className="text-primary font-semibold cursor-pointer"
                      onClick={() => {
                        setAlertsOpen(false);
                        notify(t("Alert panel closed."));
                      }}
                    >
                      {t("Close")}
                    </button>
                  </div>
                  <div className="flex items-start gap-2 rounded-xl bg-amber-500/12 p-2.5 text-amber-800 dark:text-amber-300">
                    <Radio className="h-4 w-4 shrink-0 mt-0.5" />
                    <div>
                      <strong className="block">{t("No live sensor alerts")}</strong>
                      <p className="opacity-85 mt-0.5">{t("Physical sensors are not connected. Demo values are not monitored.")}</p>
                    </div>
                  </div>
                  <Link
                    to="/app/monitoring"
                    className="inline-flex items-center gap-1 font-bold text-primary hover:underline"
                    onClick={() => setAlertsOpen(false)}
                  >
                    {t("View monitoring")} →
                  </Link>
                </div>
              )}
            </div>
          </div>
        </header>

        {fields.length === 0 && !location.pathname.endsWith("/fields") && (
          <div className="liquid-glass-subtle rounded-2xl px-4 py-2.5 text-xs flex items-center gap-2 text-muted-foreground">
            <CircleHelp className="h-4 w-4 text-emerald-600 shrink-0" />
            <span>{t("Add a field to start building your farm overview.")}</span>
            <Link to="/app/fields" className="font-bold text-primary hover:underline">
              {t("Add a field")}
            </Link>
          </div>
        )}

        <main className="flex-1 min-w-0">
          <Outlet />
        </main>

        <footer className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground pt-4 border-t border-border/50">
          <span>© 2026 AgroNova AI</span>
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" /> {t("Built for thoughtful farming")}
          </span>
          <Link to="/app/settings" className="hover:text-foreground">
            {t("Help & support")}
          </Link>
        </footer>
      </div>

      {/* Mobile bottom bar */}
      <nav className="liquid-glass-strong fixed bottom-2 inset-x-2 z-40 rounded-2xl grid grid-cols-5 p-1 md:hidden">
        {[
          { to: "/app/dashboard", label: t("Home"), icon: Gauge },
          { to: "/app/fields", label: t("Fields"), icon: MapPinned },
          { to: "/app/monitoring", label: t("Devices"), icon: Radio },
          { to: "/app/irrigation", label: t("Water"), icon: Droplets },
          { to: "/app/settings", label: t("More"), icon: Settings },
        ].map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              cn(
                "flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-semibold",
                isActive ? "bg-primary text-primary-foreground" : "text-muted-foreground",
              )
            }
          >
            <Icon className="h-4 w-4" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <UpgradeModal
        open={upgradeOpen}
        currentPlan={currentPlan}
        onClose={() => setUpgradeOpen(false)}
        onPlanChanged={onPlanUpdated}
      />
    </div>
  );
}

function AdminShell({
  signOut,
  authProfile,
  isLocalDemo,
}: {
  signOut: () => void;
  authProfile: AuthProfile;
  isLocalDemo: boolean;
}) {
  const { t } = usePreferences();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const notify = useToast();
  const active = adminNavigation.find((item) => location.pathname === item.to);

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between gap-4">
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <BrandLockup to="/admin/overview" />
          <button
            type="button"
            className="md:hidden rounded-lg p-1.5 text-muted-foreground hover:bg-muted cursor-pointer"
            aria-label={t("Close navigation")}
            onClick={() => setMobileOpen(false)}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="rounded-2xl border border-amber-500/35 bg-amber-500/12 p-3 flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500 text-white shrink-0">
            <ShieldAlert className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <strong className="block text-xs font-extrabold text-amber-900 dark:text-amber-200">{t("Super Admin Console")}</strong>
            <span className="block text-[10px] text-amber-800/80 dark:text-amber-300/80">
              {isLocalDemo ? "Local RBAC · Platform" : "Cloud RBAC · Platform"}
            </span>
          </div>
        </div>

        <Link
          to="/app/dashboard"
          onClick={() => setMobileOpen(false)}
          className="flex items-center justify-between gap-2 rounded-2xl bg-background/60 border border-border/60 px-3 py-2 text-xs font-semibold text-foreground hover:bg-muted/70 transition-colors"
        >
          <span className="inline-flex items-center gap-2">
            <Gauge className="h-4 w-4 text-emerald-600" /> {t("Open Farm Cabinet")}
          </span>
          <span>→</span>
        </Link>

        <nav className="space-y-4" aria-label="Super Admin navigation">
          {["PLATFORM", "GOVERNANCE"].map((group) => (
            <div key={group} className="space-y-1">
              <div className="px-2.5 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground/80">
                {t(group)}
              </div>
              {adminNavigation
                .filter((item) => item.group === group)
                .map(({ label, to, icon: Icon }) => (
                  <NavLink
                    key={to}
                    to={to}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        "flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition-all",
                        isActive
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : "text-muted-foreground hover:bg-emerald-500/10 hover:text-foreground",
                      )
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{t(label)}</span>
                  </NavLink>
                ))}
            </div>
          ))}
        </nav>
      </div>

      <div className="space-y-2.5 pt-3 border-t border-border/60">
        <div className="flex items-center gap-2.5 rounded-2xl bg-background/55 border border-border/60 p-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/20 text-amber-700 dark:text-amber-300 text-xs font-extrabold shrink-0">
            SA
          </div>
          <div className="flex-1 min-w-0">
            <strong className="block text-xs font-bold truncate">{authProfile.user.displayName}</strong>
            <span className="block text-[10px] text-muted-foreground truncate">{authProfile.user.email}</span>
          </div>
          <button
            type="button"
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-rose-500/12 hover:text-rose-600 cursor-pointer"
            aria-label={t("Sign out")}
            title={t("Sign out")}
            onClick={() => {
              signOut();
              notify(t("Signed out."));
            }}
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="ambient-canvas min-h-screen flex">
      {mobileOpen && (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-xs md:hidden"
          aria-label={t("Close navigation")}
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={cn(
          "liquid-glass-strong fixed inset-y-3 left-3 z-50 w-64 rounded-3xl p-4 transition-transform duration-200 md:sticky md:top-3 md:h-[calc(100vh-1.5rem)] md:ml-3 md:my-3 md:translate-x-0 overflow-y-auto shrink-0",
          mobileOpen ? "translate-x-0" : "-translate-x-[115%]",
        )}
      >
        {sidebarContent}
      </aside>

      <div className="flex-1 min-w-0 flex flex-col p-3 sm:p-4 lg:p-5 gap-4">
        <header className="liquid-glass rounded-2xl px-4 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              className="md:hidden rounded-xl p-1.5 text-muted-foreground hover:bg-muted cursor-pointer"
              aria-label={t("Open navigation")}
              onClick={() => setMobileOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-xs truncate">
              <span className="text-muted-foreground hidden sm:inline">{t("Super Admin Console")}</span>
              <span className="text-muted-foreground hidden sm:inline">/</span>
              <strong className="font-display font-bold truncate">{t(active?.label || "Platform overview")}</strong>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="hidden md:block">
              <StatusPill tone="amber">RBAC: super_admin</StatusPill>
            </div>
            <LanguagePill className="hidden sm:inline-flex" />
            <ThemeSwitchPill />
          </div>
        </header>

        <main className="flex-1 min-w-0">
          <Outlet />
        </main>

        <footer className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground pt-4 border-t border-border/50">
          <span>© 2026 AgroNova AI · Super Admin Governance</span>
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="h-3.5 w-3.5 text-amber-600" /> Server-enforced RBAC
          </span>
        </footer>
      </div>
    </div>
  );
}
