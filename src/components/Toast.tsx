import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { Check, CircleAlert, X } from "lucide-react";
import { cn } from "@/lib/utils";

type ToastMessage = { id: number; text: string; tone: "success" | "error" };
const ToastContext = createContext<(text: string, tone?: ToastMessage["tone"]) => void>(() => undefined);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [messages, setMessages] = useState<ToastMessage[]>([]);
  const notify = useCallback((text: string, tone: ToastMessage["tone"] = "success") => {
    const id = Date.now() + Math.random();
    setMessages((items) => [...items, { id, text, tone }]);
    window.setTimeout(() => setMessages((items) => items.filter((item) => item.id !== id)), 4200);
  }, []);

  return (
    <ToastContext.Provider value={notify}>
      {children}
      <div className="fixed bottom-4 right-4 z-[70] flex flex-col gap-2 max-w-sm w-[calc(100%-2rem)] sm:w-auto pointer-events-none" aria-live="polite">
        {messages.map((message) => (
          <div
            key={message.id}
            className={cn(
              "liquid-glass-strong pointer-events-auto flex items-center gap-2.5 rounded-2xl px-4 py-3 text-xs font-medium shadow-xl transition-all",
              message.tone === "success"
                ? "border-emerald-500/30 text-foreground"
                : "border-rose-500/35 text-rose-700 dark:text-rose-300",
            )}
          >
            <span
              className={cn(
                "flex h-6 w-6 shrink-0 items-center justify-center rounded-full",
                message.tone === "success"
                  ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                  : "bg-rose-500/15 text-rose-600 dark:text-rose-400",
              )}
            >
              {message.tone === "success" ? <Check className="h-3.5 w-3.5" /> : <CircleAlert className="h-3.5 w-3.5" />}
            </span>
            <span className="flex-1">{message.text}</span>
            <button
              aria-label="Dismiss notification"
              className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
              onClick={() => setMessages((items) => items.filter((item) => item.id !== message.id))}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
