import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { createContext, type ReactNode, useCallback, useContext, useState } from "react";

type ToastTone = "success" | "error" | "info";

interface ToastItem {
  id: string;
  tone: ToastTone;
  title: string;
  description?: string;
}

interface ToastContextValue {
  toast: (tone: ToastTone, title: string, description?: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback(
    (tone: ToastTone, title: string, description?: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setItems((prev) => [...prev.slice(-3), { id, tone, title, description }]);
      window.setTimeout(() => {
        dismiss(id);
      }, 4200);
    },
    [dismiss],
  );

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div
        aria-live="polite"
        className="no-print pointer-events-none fixed right-4 bottom-20 z-50 flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2 sm:bottom-5"
      >
        {items.map((item) => {
          const Icon =
            item.tone === "success" ? CheckCircle2 : item.tone === "error" ? AlertCircle : Info;
          const isError = item.tone === "error";

          return (
            <div
              key={item.id}
              className={`pointer-events-auto flex items-start gap-2.5 rounded-md border p-3 shadow-lg transition-all ${
                isError
                  ? "border-[#0A0A0A] bg-[#0A0A0A] text-white"
                  : "border-[#0A0A0A] bg-white text-[#0A0A0A]"
              }`}
            >
              <Icon
                className={`mt-0.5 h-4 w-4 shrink-0 ${isError ? "text-white" : "text-[#0A0A0A]"}`}
              />
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold leading-snug">{item.title}</p>
                {item.description ? (
                  <p
                    className={`mt-0.5 text-[12px] ${isError ? "text-[#D4D4D4]" : "text-[#525252]"}`}
                  >
                    {item.description}
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => dismiss(item.id)}
                className={`rounded p-1 transition-colors ${
                  isError
                    ? "text-[#A3A3A3] hover:bg-[#262626] hover:text-white"
                    : "text-[#737373] hover:bg-[#F2F2F2] hover:text-[#0A0A0A]"
                }`}
                aria-label="Close notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside ToastProvider");
  return ctx;
}
