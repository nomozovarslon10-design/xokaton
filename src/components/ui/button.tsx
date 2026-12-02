import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 cursor-pointer active:scale-[0.98]",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-[0_8px_20px_-6px_rgba(31,107,71,0.45)] hover:bg-primary/90 hover:-translate-y-0.5",
        glass:
          "liquid-glass text-foreground hover:bg-white/80 dark:hover:bg-emerald-950/75 hover:-translate-y-0.5",
        outline:
          "border border-border bg-white/60 dark:bg-emerald-950/40 backdrop-blur-md text-foreground hover:bg-white/85 dark:hover:bg-emerald-900/50",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        ghost:
          "hover:bg-emerald-500/10 text-muted-foreground hover:text-foreground",
        destructive:
          "bg-destructive/12 text-destructive border border-destructive/25 hover:bg-destructive/20",
        lime:
          "bg-[#c8df7e] text-[#173220] font-bold shadow-[0_8px_20px_-6px_rgba(164,198,84,0.45)] hover:bg-[#d3e88e] hover:-translate-y-0.5",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 rounded-lg px-3 text-xs",
        lg: "h-12 rounded-xl px-6 text-sm",
        icon: "h-9 w-9 rounded-xl",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />;
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
