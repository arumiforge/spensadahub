import { useQuery } from "@tanstack/react-query";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  GanttChart,
  ListFilter,
} from "lucide-react";
import { useMemo, useState } from "react";
import { ACADEMIC_MONTHS, formatWibRange } from "../../shared/lib/wib";
import { PageHeader } from "../components/ui/ConsolePrimitives";
import { PriorityBadge, TaskStatusBadge } from "../components/ui/StatusBadge";
import { apiRequest } from "../lib/api";
import { useAppSession } from "../lib/auth-context";
import { useRouter } from "../lib/router";

interface CalendarPayload {
  todayWib: string;
  academicYear: {
    id: string;
    name: string;
    startDate: string;
    endDate: string;
  } | null;
  events: Array<{
    id: string;
    code: string;
    title: string;
    slug: string;
    startDate: string;
    endDate: string;
    priority: string;
    categoryName: string;
    picName: string | null;
    totalTasks: number;
    doneTasks: number;
    overdueTasks: number;
    progressPct: number;
  }>;
  deadlines: Array<{
    id: string;
    eventId: string;
    eventSlug: string;
    eventTitle: string;
    title: string;
    deadlineDate: string;
    status: string;
    effectiveStatus: string;
    urgencyLabel: string;
    picName: string;
  }>;
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function CalendarPage() {
  const { selectedYearId } = useAppSession();
  const { navigate } = useRouter();

  const [viewMode, setViewMode] = useState<"month" | "timeline">("timeline");
  const [showDeadlines, setShowDeadlines] = useState(true);
  const [activeMonthIdx, setActiveMonthIdx] = useState(5);

  const { data, isLoading } = useQuery({
    queryKey: ["calendar-view", selectedYearId],
    queryFn: () =>
      apiRequest<CalendarPayload>(
        `/api/events/calendar?academicYearId=${encodeURIComponent(selectedYearId)}`,
      ),
    enabled: Boolean(selectedYearId),
  });

  const startYear = Number((data?.academicYear?.startDate ?? "2026-07-01").slice(0, 4));
  const selectedMonthMeta = ACADEMIC_MONTHS[activeMonthIdx] ?? ACADEMIC_MONTHS[0];
  const calendarYear = selectedMonthMeta.month >= 7 ? startYear : startYear + 1;

  const monthGridDays = useMemo(() => {
    const firstDay = new Date(Date.UTC(calendarYear, selectedMonthMeta.month - 1, 1));
    const daysInMonth = new Date(Date.UTC(calendarYear, selectedMonthMeta.month, 0)).getUTCDate();
    const startOffset = (firstDay.getUTCDay() + 6) % 7;

    const cells: Array<{ dateStr: string | null; dayNum: number | null }> = [];
    for (let i = 0; i < startOffset; i++) cells.push({ dateStr: null, dayNum: null });
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${calendarYear}-${String(selectedMonthMeta.month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      cells.push({ dateStr, dayNum: d });
    }
    return cells;
  }, [calendarYear, selectedMonthMeta.month]);

  const monthPrefix = `${calendarYear}-${String(selectedMonthMeta.month).padStart(2, "0")}`;
  const eventsInActiveMonth = (data?.events ?? []).filter(
    (ev) => ev.startDate.startsWith(monthPrefix) || ev.endDate.startsWith(monthPrefix),
  );
  const deadlinesInActiveMonth = showDeadlines
    ? (data?.deadlines ?? []).filter((d) => d.deadlineDate.startsWith(monthPrefix))
    : [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="SCHEDULE / ACADEMIC CALENDAR"
        title={`Academic & Publication Calendar ${data?.academicYear?.name ?? "2026/2027"}`}
        description="July–June school agenda roadmap with team design deadlines for SMP Negeri 1 Dawe."
        actions={
          <>
            <label className="inline-flex min-h-[36px] cursor-pointer items-center gap-2 rounded-md border border-[#D4D4D4] bg-white px-3 text-[12.5px] font-medium text-[#262626] hover:border-[#0A0A0A]">
              <input
                type="checkbox"
                checked={showDeadlines}
                onChange={(e) => setShowDeadlines(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-[#BDBDBD] accent-[#0A0A0A]"
              />
              <Clock className="h-3.5 w-3.5 text-[#525252]" /> Show Design Deadlines
            </label>

            <div className="ds-segmented">
              <button
                type="button"
                onClick={() => setViewMode("timeline")}
                className={viewMode === "timeline" ? "ds-seg-btn ds-seg-btn-active" : "ds-seg-btn"}
              >
                <GanttChart className="h-3.5 w-3.5" /> 12-Month Timeline
              </button>
              <button
                type="button"
                onClick={() => setViewMode("month")}
                className={viewMode === "month" ? "ds-seg-btn ds-seg-btn-active" : "ds-seg-btn"}
              >
                <CalendarDays className="h-3.5 w-3.5" /> Monthly Calendar
              </button>
            </div>
          </>
        }
      />

      {isLoading ? (
        <div className="h-96 animate-pulse rounded-lg border border-[#E0E0E0] bg-[#F2F2F2]" />
      ) : viewMode === "timeline" ? (
        /* Mode 1: 12-Month Academic Timeline (July -> June) */
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {ACADEMIC_MONTHS.map((m, idx) => {
            const yr = m.month >= 7 ? startYear : startYear + 1;
            const prefix = `${yr}-${String(m.month).padStart(2, "0")}`;
            const monthEvents = (data?.events ?? []).filter(
              (ev) => ev.startDate.startsWith(prefix) || ev.endDate.startsWith(prefix),
            );
            const monthDeadlines = showDeadlines
              ? (data?.deadlines ?? []).filter((d) => d.deadlineDate.startsWith(prefix))
              : [];

            return (
              <div key={prefix} className="ds-panel flex flex-col p-4">
                <div className="flex items-center justify-between border-b border-[#EDEDED] pb-2.5">
                  <div>
                    <h2 className="text-[14.5px] font-semibold text-[#0A0A0A]">
                      {m.name} {yr}
                    </h2>
                    <p className="font-mono text-[11px] text-[#737373]">
                      {monthEvents.length} {monthEvents.length === 1 ? "event" : "events"}
                      {showDeadlines
                        ? ` • ${monthDeadlines.length} ${monthDeadlines.length === 1 ? "deadline" : "deadlines"}`
                        : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveMonthIdx(idx);
                      setViewMode("month");
                    }}
                    className="ds-btn-secondary min-h-[28px] px-2.5 text-[11.5px]"
                  >
                    Open Grid
                  </button>
                </div>

                <div className="mt-3 flex-1 space-y-2">
                  {monthEvents.length === 0 && monthDeadlines.length === 0 ? (
                    <p className="py-4 text-center text-[12px] text-[#8A8A8A]">
                      No scheduled items
                    </p>
                  ) : null}

                  {monthEvents.map((ev) => (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => navigate(`/events/${ev.slug}`)}
                      className="block w-full rounded border border-[#E0E0E0] bg-[#FAFAFA] p-2.5 text-left transition-colors hover:border-[#0A0A0A] hover:bg-white"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-medium text-[#525252]">
                          {formatWibRange(ev.startDate, ev.endDate)}
                        </span>
                        <PriorityBadge priority={ev.priority} />
                      </div>
                      <p className="mt-1 text-[13px] font-semibold text-[#0A0A0A]">{ev.title}</p>
                      <div className="mt-2 flex items-center justify-between font-mono text-[11px] text-[#525252]">
                        <span>
                          {ev.doneTasks}/{ev.totalTasks} done
                        </span>
                        <span className="font-semibold text-[#0A0A0A]">{ev.progressPct}%</span>
                      </div>
                      <div className="ds-progress-track mt-1">
                        <div className="ds-progress-fill" style={{ width: `${ev.progressPct}%` }} />
                      </div>
                    </button>
                  ))}

                  {monthDeadlines.map((dl) => (
                    <button
                      key={dl.id}
                      type="button"
                      onClick={() => navigate(`/events/${dl.eventSlug}`)}
                      className="flex w-full items-center justify-between gap-2 rounded border border-dashed border-[#A3A3A3] bg-white px-2.5 py-2 text-left text-[12px] transition-colors hover:border-[#0A0A0A]"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-[#0A0A0A]">
                          Deadline: {dl.title}
                        </p>
                        <p className="font-mono text-[11px] text-[#737373]">
                          {dl.deadlineDate} • {dl.picName}
                        </p>
                      </div>
                      <TaskStatusBadge status={dl.effectiveStatus} />
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Mode 2: Monthly Calendar Grid (Desktop) & Agenda List (Mobile) */
        <div className="ds-panel space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={activeMonthIdx <= 0}
                onClick={() => setActiveMonthIdx((i) => Math.max(0, i - 1))}
                className="ds-btn-secondary h-9 w-9 p-0"
                aria-label="Previous month"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <h2 className="min-w-[160px] text-center text-[16px] font-semibold text-[#0A0A0A]">
                {selectedMonthMeta.name} {calendarYear}
              </h2>
              <button
                type="button"
                disabled={activeMonthIdx >= ACADEMIC_MONTHS.length - 1}
                onClick={() =>
                  setActiveMonthIdx((i) => Math.min(ACADEMIC_MONTHS.length - 1, i + 1))
                }
                className="ds-btn-secondary h-9 w-9 p-0"
                aria-label="Next month"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-wrap gap-1">
              {ACADEMIC_MONTHS.map((m, idx) => (
                <button
                  key={m.month}
                  type="button"
                  onClick={() => setActiveMonthIdx(idx)}
                  className={`rounded px-2.5 py-1 font-mono text-[11.5px] font-medium transition-colors ${
                    idx === activeMonthIdx
                      ? "bg-[#0A0A0A] text-white"
                      : "border border-[#E0E0E0] bg-[#FAFAFA] text-[#525252] hover:border-[#0A0A0A] hover:text-[#0A0A0A]"
                  }`}
                >
                  {m.short}
                </button>
              ))}
            </div>
          </div>

          {/* Desktop 7-Column Grid */}
          <div className="hidden md:block">
            <div className="grid grid-cols-7 border-b border-[#E0E0E0] bg-[#FAFAFA] py-2 text-center font-mono text-[11px] font-semibold tracking-wider text-[#525252] uppercase">
              {WEEKDAYS.map((w) => (
                <div key={w}>{w}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 divide-x divide-y divide-[#E0E0E0] border-x border-b border-[#E0E0E0]">
              {monthGridDays.map((cell, idx) => {
                if (!cell.dateStr) {
                  return <div key={`empty-${idx}`} className="min-h-[112px] bg-[#FAFAFA]" />;
                }
                const dayEvents = eventsInActiveMonth.filter(
                  (e) => e.startDate <= cell.dateStr! && e.endDate >= cell.dateStr!,
                );
                const dayDeadlines = deadlinesInActiveMonth.filter(
                  (d) => d.deadlineDate === cell.dateStr,
                );
                const isToday = cell.dateStr === data?.todayWib;

                return (
                  <div
                    key={cell.dateStr}
                    className={`min-h-[112px] p-1.5 ${isToday ? "bg-[#F5F5F5]" : "bg-white"}`}
                  >
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded font-mono text-[11.5px] font-semibold ${
                        isToday ? "bg-[#0A0A0A] text-white" : "text-[#404040]"
                      }`}
                    >
                      {cell.dayNum}
                    </span>
                    <div className="mt-1 space-y-1">
                      {dayEvents.map((ev) => (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() => navigate(`/events/${ev.slug}`)}
                          className="block w-full truncate rounded border border-[#D4D4D4] bg-[#F2F2F2] px-1.5 py-0.5 text-left text-[11px] font-semibold text-[#0A0A0A] hover:border-[#0A0A0A]"
                          title={ev.title}
                        >
                          {ev.title}
                        </button>
                      ))}
                      {dayDeadlines.map((dl) => (
                        <button
                          key={dl.id}
                          type="button"
                          onClick={() => navigate(`/events/${dl.eventSlug}`)}
                          className={`block w-full truncate rounded border px-1.5 py-0.5 text-left text-[11px] font-medium ${
                            dl.effectiveStatus === "overdue"
                              ? "border-[#0A0A0A] bg-[#0A0A0A] text-white"
                              : dl.effectiveStatus === "done"
                                ? "border-[#BDBDBD] bg-[#EFEFEF] text-[#404040]"
                                : "border-dashed border-[#0A0A0A] bg-white text-[#0A0A0A]"
                          }`}
                          title={`Deadline: ${dl.title}`}
                        >
                          DL: {dl.title}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Mobile Responsive Agenda View */}
          <div className="space-y-2.5 md:hidden">
            <p className="flex items-center gap-1.5 font-mono text-[11px] font-semibold text-[#737373] uppercase">
              <ListFilter className="h-3.5 w-3.5" /> {selectedMonthMeta.name} {calendarYear} Agenda
            </p>
            {eventsInActiveMonth.length === 0 && deadlinesInActiveMonth.length === 0 ? (
              <p className="rounded border border-[#E5E5E5] bg-[#FAFAFA] p-4 text-center text-[13px] text-[#737373]">
                No scheduled events this month.
              </p>
            ) : null}
            {eventsInActiveMonth.map((ev) => (
              <button
                key={ev.id}
                type="button"
                onClick={() => navigate(`/events/${ev.slug}`)}
                className="block w-full rounded border border-[#E0E0E0] bg-[#FAFAFA] p-3 text-left hover:border-[#0A0A0A]"
              >
                <p className="font-mono text-[11px] font-medium text-[#525252]">
                  {formatWibRange(ev.startDate, ev.endDate)}
                </p>
                <p className="mt-0.5 text-[13.5px] font-semibold text-[#0A0A0A]">{ev.title}</p>
              </button>
            ))}
            {deadlinesInActiveMonth.map((dl) => (
              <button
                key={dl.id}
                type="button"
                onClick={() => navigate(`/events/${dl.eventSlug}`)}
                className="flex w-full items-center justify-between gap-2 rounded border border-dashed border-[#A3A3A3] bg-white p-3 text-left text-[12px]"
              >
                <div>
                  <p className="font-semibold text-[#0A0A0A]">Deadline: {dl.title}</p>
                  <p className="font-mono text-[#737373]">{dl.deadlineDate}</p>
                </div>
                <TaskStatusBadge status={dl.effectiveStatus} />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
