import type { ReactNode } from "react";

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="no-print flex flex-col justify-between gap-4 border-b border-[#E5E5E5] pb-4 sm:flex-row sm:items-end">
      <div className="min-w-0">
        {eyebrow ? (
          <p className="font-mono text-[11px] font-medium tracking-[0.06em] text-[#737373] uppercase">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="mt-0.5 text-[20px] font-semibold tracking-[-0.02em] text-[#0A0A0A] sm:text-[22px]">
          {title}
        </h1>
        {description ? (
          <p className="mt-1 max-w-3xl text-[13.5px] leading-relaxed text-[#525252]">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export interface MetricItem {
  label: string;
  value: string | number;
  sublabel?: string;
  badge?: string;
  onClick?: () => void;
}

export function MetricStrip({ items, columns = 4 }: { items: MetricItem[]; columns?: 2 | 3 | 4 }) {
  const colClass =
    columns === 2
      ? "sm:grid-cols-2"
      : columns === 3
        ? "sm:grid-cols-3"
        : "sm:grid-cols-2 lg:grid-cols-4";

  return (
    <div
      className={`ds-panel grid divide-y divide-[#E5E5E5] overflow-hidden sm:divide-x sm:divide-y-0 ${colClass}`}
    >
      {items.map((item) => {
        const inner = (
          <>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-medium tracking-[0.05em] text-[#737373] uppercase">
                {item.label}
              </span>
              {item.badge ? (
                <span className="rounded bg-[#0A0A0A] px-1.5 py-0.5 font-mono text-[10px] font-medium text-white uppercase">
                  {item.badge}
                </span>
              ) : null}
            </div>
            <p className="mt-2 font-mono text-[24px] leading-none font-semibold tracking-tight text-[#0A0A0A] tabular-nums sm:text-[26px]">
              {item.value}
            </p>
            {item.sublabel ? (
              <p className="mt-1.5 truncate text-[12px] text-[#525252]">{item.sublabel}</p>
            ) : null}
          </>
        );

        if (item.onClick) {
          return (
            <button
              key={item.label}
              type="button"
              onClick={item.onClick}
              className="p-4 text-left transition-colors hover:bg-[#FAFAFA]"
            >
              {inner}
            </button>
          );
        }

        return (
          <div key={item.label} className="p-4">
            {inner}
          </div>
        );
      })}
    </div>
  );
}

export function SectionHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-2">
      <div>
        <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#0A0A0A]">{title}</h2>
        {description ? <p className="mt-0.5 text-[13px] text-[#525252]">{description}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function Callout({
  title,
  children,
  emphasis = "default",
}: {
  title?: string;
  children: ReactNode;
  emphasis?: "default" | "inverted";
}) {
  if (emphasis === "inverted") {
    return (
      <div className="rounded-md border border-[#0A0A0A] bg-[#0A0A0A] px-3.5 py-2.5 text-[13px] text-white">
        {title ? <p className="font-semibold text-white">{title}</p> : null}
        <div className={title ? "mt-1 text-[#E5E5E5]" : "text-[#E5E5E5]"}>{children}</div>
      </div>
    );
  }

  return (
    <div className="rounded-md border border-[#E0E0E0] border-l-[3px] border-l-[#0A0A0A] bg-[#FAFAFA] px-3.5 py-2.5 text-[13px] text-[#262626]">
      {title ? <p className="font-semibold text-[#0A0A0A]">{title}</p> : null}
      <div className={title ? "mt-0.5 text-[#404040]" : "text-[#404040]"}>{children}</div>
    </div>
  );
}
