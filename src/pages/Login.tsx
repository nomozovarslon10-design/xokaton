import { ArrowLeft, ArrowRight, Leaf, LockKeyhole, ShieldCheck, Sprout, UserCheck } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import type { Session } from "@supabase/supabase-js";
import { api, enterLocalDemoSession, setSessionToken } from "../api";
import { supabase, supabaseConfigured } from "../supabase";
import type { AuthProfile } from "../types";
import type { Role } from "../lib/rbac";
import { BrandLockup, LanguagePill, ThemeSwitchPill } from "../components/ThemeControls";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Badge } from "../components/ui/badge";
import { usePreferences } from "../preferences";

export function Login({
  onSignIn,
}: {
  onSignIn: (session: Session | "demo", profile?: AuthProfile | null) => void;
}) {
  const { t } = usePreferences();
  const [mode, setMode] = useState<"sign-in" | "sign-up">("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const navigate = useNavigate();

  async function enterDemo(role: Role) {
    setError("");
    setLoading(true);
    try {
      enterLocalDemoSession(role);
      const profile = await api.authMe();
      onSignIn("demo", profile);
      navigate(profile.role === "super_admin" ? "/admin/overview" : "/app/dashboard");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not enter demo workspace.");
    } finally {
      setLoading(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (!supabaseConfigured || !supabase) {
      setError("Account sign-in is not configured yet. Add the Supabase project URL and public anon key to .env, then restart the app.");
      return;
    }
    if (password.length < 8) {
      setError("Use a password with at least 8 characters.");
      return;
    }
    setLoading(true);
    try {
      if (mode === "sign-up") {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { display_name: displayName.trim() } },
        });
        if (signUpError) throw signUpError;
        if (data.session) {
          setSessionToken(data.session.access_token);
          const profile = await api.authMe().catch(() => null);
          onSignIn(data.session, profile);
          navigate(profile?.role === "super_admin" ? "/admin/overview" : "/app/dashboard");
        } else {
          setMessage("Account created. Check your email to confirm the address, then sign in.");
          setMode("sign-in");
        }
      } else {
        const { data, error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInError) throw signInError;
        if (!data.session) throw new Error("Sign-in succeeded but no session was returned. Try again.");
        setSessionToken(data.session.access_token);
        const profile = await api.authMe().catch(() => null);
        onSignIn(data.session, profile);
        navigate(profile?.role === "super_admin" ? "/admin/overview" : "/app/dashboard");
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not authenticate with Supabase.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="ambient-canvas min-h-screen grid lg:grid-cols-12 relative overflow-hidden">
      {/* Left atmospheric glass stage */}
      <div className="hidden lg:flex lg:col-span-5 flex-col justify-between p-8 relative bg-gradient-to-br from-emerald-950 via-emerald-900 to-teal-950 text-white overflow-hidden">
        <div
          className="absolute inset-0 opacity-35 bg-cover bg-center"
          style={{ backgroundImage: 'url("https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1400&q=85")' }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-emerald-950 via-emerald-950/55 to-emerald-950/35" />

        <div className="relative z-10 flex items-center justify-between">
          <Link to="/" className="inline-flex items-center gap-2.5 text-white">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/25 border border-white/25 backdrop-blur-md">
              <Sprout className="h-4.5 w-4.5 text-lime-300" />
            </span>
            <span className="font-display text-lg font-extrabold tracking-tight">
              agronova<span className="text-lime-300 text-[10px] ml-0.5 align-top">AI</span>
            </span>
          </Link>
        </div>

        <div className="relative z-10 space-y-5 max-w-md">
          <Badge variant="demo" className="bg-white/15 text-lime-200 border-white/20">
            <Leaf className="h-3 w-3" /> SMART FIELDS · RBAC GOVERNED
          </Badge>
          <h1 className="font-display text-4xl font-extrabold leading-tight">
            A season of growth starts{" "}
            <span className="font-serif italic font-normal text-lime-300">with insight.</span>
          </h1>
          <p className="text-sm text-emerald-100/80 leading-relaxed">
            Role-protected access for both Farm Managers and Platform Super Admins. Every workspace is isolated and audited.
          </p>
          <div className="grid grid-cols-2 gap-3 pt-2">
            <div className="rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 p-3.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-lime-300">User Cabinet</div>
              <div className="text-xs text-white/90 mt-1">Fields, weather, irrigation & AI agronomist</div>
            </div>
            <div className="rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 p-3.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">Super Admin</div>
              <div className="text-xs text-white/90 mt-1">RBAC roles, tenants, telemetry & audit logs</div>
            </div>
          </div>
        </div>

        <div className="relative z-10 text-xs text-emerald-200/70">
          AgroNova AI · Smart Fields. Better Decisions.
        </div>
      </div>

      {/* Right auth card */}
      <div className="lg:col-span-7 flex flex-col justify-between p-5 sm:p-8 lg:p-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link to="/" className="inline-flex items-center gap-2 text-xs font-bold text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="h-4 w-4" /> Back to AgroNova
          </Link>
          <div className="flex items-center gap-2">
            <LanguagePill />
            <ThemeSwitchPill />
          </div>
        </div>
        <div className="lg:hidden mt-4 flex justify-center">
          <BrandLockup to="/" />
        </div>

        <div className="mx-auto w-full max-w-md my-8">
          <div className="liquid-glass rounded-3xl p-6 sm:p-8 space-y-5">
            <div className="space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-700 dark:text-emerald-400">
                SECURE WORKSPACE ACCESS
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
                {mode === "sign-in" ? "Sign in to AgroNova" : "Create farm account"}
              </h2>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Authenticate with Supabase, or choose a role-scoped local demo session during development.
              </p>
            </div>

            {!supabaseConfigured && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-300" role="status">
                Supabase cloud auth is optional locally. Configure `.env` for cloud accounts, or use the local demo roles below.
              </div>
            )}

            <form className="space-y-3.5" onSubmit={(e) => void submit(e)}>
              {mode === "sign-up" && (
                <label className="block space-y-1.5 text-xs font-semibold">
                  <span>{t("Display name")}</span>
                  <Input
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    maxLength={70}
                    autoComplete="name"
                    placeholder="Farm Manager"
                    required
                  />
                </label>
              )}
              <label className="block space-y-1.5 text-xs font-semibold">
                <span>Email address</span>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  placeholder="manager@agronova.uz"
                  required
                />
              </label>
              <label className="block space-y-1.5 text-xs font-semibold">
                <span>Password</span>
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={8}
                  autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
                  placeholder="••••••••"
                  required
                />
              </label>

              <Button className="w-full" size="lg" type="submit" disabled={loading || !supabaseConfigured}>
                {loading ? "Connecting…" : mode === "sign-in" ? "Sign in" : "Create account"}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </form>

            {error && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300" role="alert">
                {error}
              </div>
            )}
            {message && (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300" role="status">
                {message}
              </div>
            )}

            <button
              type="button"
              className="w-full text-center text-xs font-semibold text-primary hover:underline cursor-pointer"
              onClick={() => {
                setError("");
                setMessage("");
                setMode((c) => (c === "sign-in" ? "sign-up" : "sign-in"));
              }}
            >
              {mode === "sign-in" ? "New to AgroNova? Create an account" : "Already have an account? Sign in"}
            </button>

            {import.meta.env.DEV && (
              <div className="pt-4 border-t border-border/60 space-y-2.5">
                <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  Local Demo RBAC Access
                </div>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  <Button
                    type="button"
                    variant="outline"
                    className="h-auto py-2.5 px-3 flex-col items-start text-left gap-1"
                    disabled={loading}
                    onClick={() => void enterDemo("user")}
                  >
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-foreground">
                      <UserCheck className="h-3.5 w-3.5 text-emerald-600" /> {t("User Cabinet")}
                    </span>
                    <span className="text-[10px] text-muted-foreground font-normal">Role: user · Farm workspace</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-auto py-2.5 px-3 flex-col items-start text-left gap-1 border-amber-500/30 hover:border-amber-500/50"
                    disabled={loading}
                    onClick={() => void enterDemo("super_admin")}
                  >
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-foreground">
                      <ShieldCheck className="h-3.5 w-3.5 text-amber-600" /> {t("Super Admin")}
                    </span>
                    <span className="text-[10px] text-muted-foreground font-normal">Role: super_admin · Console</span>
                  </Button>
                </div>
              </div>
            )}

            <div className="flex items-start gap-2 text-[11px] text-muted-foreground pt-1">
              <LockKeyhole className="h-3.5 w-3.5 shrink-0 mt-0.5" />
              <span>Cloud passwords are handled by Supabase Auth. Permissions are verified by the server on every request.</span>
            </div>
          </div>
        </div>

        <div className="text-center text-xs text-muted-foreground">
          © 2026 AgroNova AI · Precision Agriculture Platform
        </div>
      </div>
    </div>
  );
}
