import {
  type EventPriority,
  PRIORITY_META,
  ROLE_LABELS,
  TASK_STATUS_META,
  TEMPLATE_STATUS_META,
  type TemplateStatus,
  type UserRole,
} from "../../../shared/constants/school";
import type { TaskDisplayStatus } from "../../../shared/lib/wib";

export function TaskStatusBadge({ status }: { status: string }) {
  const key = (status in TASK_STATUS_META ? status : "todo") as TaskDisplayStatus;
  const meta = TASK_STATUS_META[key];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[11.5px] font-medium tracking-tight whitespace-nowrap ${meta.bgClass}`}
    >
      <span aria-hidden="true" className="font-mono text-[10px]">
        {meta.dot}
      </span>
      {meta.label}
    </span>
  );
}

export function TemplateStatusBadge({ status }: { status: string }) {
  const key = (status in TEMPLATE_STATUS_META ? status : "official") as TemplateStatus;
  const meta = TEMPLATE_STATUS_META[key];
  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 text-[11.5px] font-medium tracking-tight whitespace-nowrap ${meta.bgClass}`}
    >
      {meta.label}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: string }) {
  const key = (priority in PRIORITY_META ? priority : "normal") as EventPriority;
  const meta = PRIORITY_META[key];
  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 text-[11.5px] font-medium tracking-tight whitespace-nowrap ${meta.bgClass}`}
    >
      {meta.label}
    </span>
  );
}

export function RoleBadge({ role }: { role: UserRole }) {
  const cls =
    role === "super_admin"
      ? "bg-[#0A0A0A] text-white border-[#0A0A0A]"
      : role === "coordinator"
        ? "bg-[#F0F0F0] text-[#0A0A0A] border-[#BDBDBD]"
        : "bg-white text-[#525252] border-[#D4D4D4]";
  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 text-[11.5px] font-medium tracking-tight whitespace-nowrap ${cls}`}
    >
      {ROLE_LABELS[role]}
    </span>
  );
}

export function RequestStatusBadge({ status }: { status: string }) {
  const map = {
    fulfilled: {
      label: "Available",
      dot: "●",
      cls: "bg-[#0A0A0A] text-white border-[#0A0A0A]",
    },
    in_progress: {
      label: "In Progress",
      dot: "◐",
      cls: "bg-[#F5F5F5] text-[#0A0A0A] border-[#A3A3A3]",
    },
    declined: {
      label: "Declined",
      dot: "×",
      cls: "bg-[#FAFAFA] text-[#737373] border-[#D4D4D4] line-through",
    },
    pending: {
      label: "Pending",
      dot: "○",
      cls: "bg-white text-[#0A0A0A] border-[#0A0A0A] border-dashed",
    },
  } as const;
  const cfg = map[status as keyof typeof map] ?? map.pending;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[11.5px] font-medium tracking-tight whitespace-nowrap ${cfg.cls}`}
    >
      <span aria-hidden="true" className="font-mono text-[10px]">
        {cfg.dot}
      </span>
      {cfg.label}
    </span>
  );
}
