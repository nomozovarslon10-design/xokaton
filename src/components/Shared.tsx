import type { ButtonHTMLAttributes, ReactNode } from "react";
import { ArrowDownRight, ArrowUpRight, CircleHelp, Info } from "lucide-react";
import { usePreferences } from "../preferences";
import { cn } from "@/lib/utils";
import { Button as ShadcnButton } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export function PageTitle({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  const { t } = usePreferences();
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="space-y-1">
        {eyebrow && (
          <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-700 dark:text-emerald-400">
            {t(eyebrow)}
          </div>
        )}
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
          {t(title)}
        </h1>
        {description && <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl leading-relaxed">{t(description)}</p>}
      </div>
      {action && <div className="flex flex-wrap items-center gap-2 shrink-0">{action}</div>}
    </div>
  );
}

export function Card({ children, className = "", id }: { children: ReactNode; className?: string; id?: string }) {
  return <section id={id} className={cn("liquid-glass rounded-2xl p-5", className)}>{children}</section>;
}

export function CardHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  const { t } = usePreferences();
  return (
    <div className="flex items-start justify-between gap-3 mb-4">
      <div className="min-w-0">
        <h2 className="font-display text-sm sm:text-base font-bold tracking-tight text-foreground">{t(title)}</h2>
        {subtitle && <p className="text-xs text-muted-foreground mt-0.5">{t(subtitle)}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function MetricCard({
  label,
  value,
  unit,
  delta,
  icon,
  tone = "green",
}: {
  label: string;
  value: string | number;
  unit?: string;
  delta?: string;
  icon: ReactNode;
  tone?: string;
}) {
  const { t } = usePreferences();
  const toneStyles: Record<string, string> = {
    green: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/20",
    lime: "bg-lime-500/18 text-lime-800 dark:text-lime-300 border-lime-500/25",
    blue: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/25",
    amber: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/25",
    rose: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/25",
  };
  return (
    <div className="liquid-glass liquid-glass-hover rounded-2xl p-4 sm:p-5 flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-muted-foreground">{t(label)}</span>
        <div className={cn("flex h-9 w-9 items-center justify-center rounded-xl border", toneStyles[tone] || toneStyles.green)}>
          {icon}
        </div>
      </div>
      <div className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
        {value}
        {unit && <span className="ml-1.5 text-xs font-semibold text-muted-foreground">{unit}</span>}
      </div>
      {delta && (
        <div className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
          <ArrowUpRight className="h-3.5 w-3.5" />
          <span>{t(delta)}</span>
        </div>
      )}
    </div>
  );
}

export function StatusPill({ children, tone = "green" }: { children: ReactNode; tone?: string }) {
  const { t } = usePreferences();
  const variant =
    tone === "amber"
      ? "amber"
      : tone === "blue"
        ? "blue"
        : tone === "demo"
          ? "demo"
          : tone === "neutral"
            ? "neutral"
            : tone === "danger" || tone === "destructive"
              ? "destructive"
              : "default";
  const dotColor =
    tone === "amber"
      ? "bg-amber-500"
      : tone === "blue"
        ? "bg-sky-500"
        : tone === "demo"
          ? "bg-lime-500"
          : tone === "neutral"
            ? "bg-slate-400"
            : tone === "danger" || tone === "destructive"
              ? "bg-rose-500"
              : "bg-emerald-500";
  return (
    <Badge variant={variant} className="whitespace-nowrap">
      <span className={cn("h-1.5 w-1.5 rounded-full", dotColor)} />
      {typeof children === "string" ? t(children) : children}
    </Badge>
  );
}

export function DemoNotice({ children }: { children: ReactNode }) {
  const { t } = usePreferences();
  return (
    <div className="liquid-glass-subtle flex items-start gap-2.5 rounded-xl border border-emerald-600/15 bg-emerald-500/[0.06] dark:bg-emerald-400/[0.06] px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground">
      <Info className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
      <span>{typeof children === "string" ? t(children) : children}</span>
    </div>
  );
}

export function EmptyState({ title, description }: { title: string; description: string }) {
  const { t } = usePreferences();
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/80 bg-white/30 dark:bg-emerald-950/20 px-5 py-8 text-center">
      <CircleHelp className="h-6 w-6 text-muted-foreground mb-2" />
      <strong className="text-sm font-bold text-foreground">{t(title)}</strong>
      <p className="text-xs text-muted-foreground mt-1 max-w-sm">{t(description)}</p>
    </div>
  );
}

export function Trend({ positive, children }: { positive: boolean; children: ReactNode }) {
  const Icon = positive ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={cn("inline-flex items-center gap-1 text-xs font-semibold", positive ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400")}>
      <Icon className="h-3.5 w-3.5" />
      {children}
    </span>
  );
}

export function Button({
  children,
  variant = "primary",
  className = "",
  asChild = false,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "outline" | "quiet" | "danger" | "lime"; asChild?: boolean }) {
  const { t } = usePreferences();
  const mapped =
    variant === "primary"
      ? "default"
      : variant === "quiet"
        ? "ghost"
        : variant === "danger"
          ? "destructive"
          : variant;
  return (
    <ShadcnButton variant={mapped} asChild={asChild} className={className} {...props}>
      {typeof children === "string" ? t(children) : children}
    </ShadcnButton>
  );
}

export function Modal({
  title,
  eyebrow,
  onClose,
  children,
  size = "default",
}: {
  title: string;
  eyebrow?: string;
  onClose: () => void;
  children: ReactNode;
  size?: "default" | "wide";
}) {
  const { t } = usePreferences();
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className={cn(size === "wide" ? "max-w-3xl" : "max-w-lg")}>
        <DialogHeader>
          {eyebrow && (
            <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-700 dark:text-emerald-400">
              {t(eyebrow)}
            </div>
          )}
          <DialogTitle>{t(title)}</DialogTitle>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

export function PageLoader({ label = "Loading workspace view…" }: { label?: string }) {
  const { t } = usePreferences();
  return (
    <div className="flex min-h-[260px] items-center justify-center gap-3 text-sm font-medium text-muted-foreground">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-emerald-500/30 border-t-emerald-600" />
      <span>{t(label)}</span>
    </div>
  );
}
