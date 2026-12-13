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
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${meta.bgClass}`}
    >
      <span aria-hidden="true">{meta.dot}</span>
      {meta.label}
    </span>
  );
}

export function TemplateStatusBadge({ status }: { status: string }) {
  const key = (status in TEMPLATE_STATUS_META ? status : "official") as TemplateStatus;
  const meta = TEMPLATE_STATUS_META[key];
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${meta.bgClass}`}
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
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${meta.bgClass}`}
    >
      {meta.label}
    </span>
  );
}

export function RoleBadge({ role }: { role: UserRole }) {
  const cls =
    role === "super_admin"
      ? "bg-[#0F2942] text-white border-[#0F2942]"
      : role === "coordinator"
        ? "bg-blue-50 text-blue-800 border-blue-200"
        : "bg-slate-100 text-slate-700 border-slate-200";
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cls}`}
    >
      {ROLE_LABELS[role]}
    </span>
  );
}
