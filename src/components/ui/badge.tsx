import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors",
  {
    variants: {
      variant: {
        default: "border-emerald-500/25 bg-emerald-500/12 text-emerald-800 dark:text-emerald-300",
        secondary: "border-border bg-secondary/80 text-secondary-foreground",
        amber: "border-amber-500/30 bg-amber-500/12 text-amber-800 dark:text-amber-300",
        blue: "border-sky-500/30 bg-sky-500/12 text-sky-800 dark:text-sky-300",
        destructive: "border-rose-500/30 bg-rose-500/12 text-rose-700 dark:text-rose-300",
        demo: "border-lime-600/25 bg-lime-500/15 text-lime-800 dark:text-lime-300",
        neutral: "border-border bg-muted/70 text-muted-foreground",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
