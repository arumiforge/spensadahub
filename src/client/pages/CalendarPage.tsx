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

const WEEKDAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

export function CalendarPage() {
  const { selectedYearId } = useAppSession();
  const { navigate } = useRouter();

  const [viewMode, setViewMode] = useState<"month" | "timeline">("timeline");
  const [showDeadlines, setShowDeadlines] = useState(true);
  const [activeMonthIdx, setActiveMonthIdx] = useState(5); // Default December / mid-year or current WIB month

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
    // Monday-start index (0 = Mon ... 6 = Sun)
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
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Kalender Akademik &amp; Publikasi {data?.academicYear?.name ?? "2026/2027"}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Peta agenda sekolah Juli–Juni beserta jadwal deadline desain tim SMP 1 Dawe.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700">
            <input
              type="checkbox"
              checked={showDeadlines}
              onChange={(e) => setShowDeadlines(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-[#0F2942]"
            />
            <Clock className="h-3.5 w-3.5 text-amber-600" /> Tampilkan Deadline Desain
          </label>

          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setViewMode("timeline")}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-bold ${
                viewMode === "timeline"
                  ? "bg-[#0F2942] text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <GanttChart className="h-3.5 w-3.5" /> Timeline 12 Bulan
            </button>
            <button
              type="button"
              onClick={() => setViewMode("month")}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-bold ${
                viewMode === "month"
                  ? "bg-[#0F2942] text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <CalendarDays className="h-3.5 w-3.5" /> Kalender Bulanan
            </button>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="h-96 animate-pulse rounded-3xl bg-slate-200/70" />
      ) : viewMode === "timeline" ? (
        /* Mode 1: 12-Month Academic Timeline (Juli -> Juni) */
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
              <div
                key={prefix}
                className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h2 className="text-base font-extrabold text-[#0F2942]">
                      {m.name} {yr}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {monthEvents.length} kegiatan
                      {showDeadlines ? ` • ${monthDeadlines.length} deadline` : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveMonthIdx(idx);
                      setViewMode("month");
                    }}
                    className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Buka Grid
                  </button>
                </div>

                <div className="mt-3 flex-1 space-y-2.5">
                  {monthEvents.length === 0 && monthDeadlines.length === 0 ? (
                    <p className="py-4 text-center text-xs text-slate-400">
                      Tidak ada agenda terjadwal
                    </p>
                  ) : null}

                  {monthEvents.map((ev) => (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => navigate(`/events/${ev.slug}`)}
                      className="block w-full rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-left transition hover:border-[#0F2942]/40 hover:bg-white"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-[#1D4ED8]">
                          {formatWibRange(ev.startDate, ev.endDate)}
                        </span>
                        <PriorityBadge priority={ev.priority} />
                      </div>
                      <p className="mt-1 text-sm font-bold text-slate-900">{ev.title}</p>
                      <div className="mt-2 flex items-center justify-between text-[11px] font-semibold text-slate-600">
                        <span>
                          {ev.doneTasks}/{ev.totalTasks} selesai
                        </span>
                        <span>{ev.progressPct}%</span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-200">
                        <div
                          className="h-full rounded-full bg-[#0F2942]"
                          style={{ width: `${ev.progressPct}%` }}
                        />
                      </div>
                    </button>
                  ))}

                  {monthDeadlines.map((dl) => (
                    <button
                      key={dl.id}
                      type="button"
                      onClick={() => navigate(`/events/${dl.eventSlug}`)}
                      className="flex w-full items-center justify-between gap-2 rounded-xl border border-amber-200/80 bg-amber-50/60 px-3 py-2 text-left text-xs hover:bg-amber-50"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-bold text-slate-800">Deadline: {dl.title}</p>
                        <p className="text-[11px] text-slate-500">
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
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={activeMonthIdx <= 0}
                onClick={() => setActiveMonthIdx((i) => Math.max(0, i - 1))}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <h2 className="min-w-[160px] text-center text-lg font-extrabold text-slate-900">
                {selectedMonthMeta.name} {calendarYear}
              </h2>
              <button
                type="button"
                disabled={activeMonthIdx >= ACADEMIC_MONTHS.length - 1}
                onClick={() =>
                  setActiveMonthIdx((i) => Math.min(ACADEMIC_MONTHS.length - 1, i + 1))
                }
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 hover:bg-slate-50 disabled:opacity-40"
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
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                    idx === activeMonthIdx
                      ? "bg-[#0F2942] text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {m.short}
                </button>
              ))}
            </div>
          </div>

          {/* Desktop 7-Column Grid */}
          <div className="hidden md:block">
            <div className="grid grid-cols-7 border-b border-slate-200 pb-2 text-center text-xs font-bold text-slate-500 uppercase">
              {WEEKDAYS.map((w) => (
                <div key={w}>{w}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 divide-x divide-y divide-slate-200 border-x border-b border-slate-200">
              {monthGridDays.map((cell, idx) => {
                if (!cell.dateStr) {
                  return <div key={`empty-${idx}`} className="min-h-[112px] bg-slate-50/70" />;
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
                    className={`min-h-[112px] p-1.5 ${isToday ? "bg-blue-50/50" : "bg-white"}`}
                  >
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                        isToday ? "bg-[#0F2942] text-white" : "text-slate-700"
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
                          className="block w-full truncate rounded-md bg-blue-100 px-1.5 py-0.5 text-left text-[11px] font-bold text-blue-950 hover:bg-blue-200"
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
                          className={`block w-full truncate rounded-md px-1.5 py-0.5 text-left text-[11px] font-semibold ${
                            dl.effectiveStatus === "overdue"
                              ? "bg-rose-100 text-rose-800"
                              : dl.effectiveStatus === "done"
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-amber-100 text-amber-900"
                          }`}
                          title={`Deadline: ${dl.title}`}
                        >
                          ⏰ {dl.title}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Mobile Responsive Agenda View */}
          <div className="space-y-3 md:hidden">
            <p className="flex items-center gap-1.5 text-xs font-bold text-slate-500 uppercase">
              <ListFilter className="h-3.5 w-3.5" /> Agenda {selectedMonthMeta.name} {calendarYear}
            </p>
            {eventsInActiveMonth.length === 0 && deadlinesInActiveMonth.length === 0 ? (
              <p className="rounded-xl bg-slate-50 p-4 text-center text-sm text-slate-500">
                Tidak ada agenda pada bulan ini.
              </p>
            ) : null}
            {eventsInActiveMonth.map((ev) => (
              <button
                key={ev.id}
                type="button"
                onClick={() => navigate(`/events/${ev.slug}`)}
                className="block w-full rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-left"
              >
                <p className="text-xs font-bold text-[#1D4ED8]">
                  {formatWibRange(ev.startDate, ev.endDate)}
                </p>
                <p className="mt-0.5 text-sm font-bold text-slate-900">{ev.title}</p>
              </button>
            ))}
            {deadlinesInActiveMonth.map((dl) => (
              <button
                key={dl.id}
                type="button"
                onClick={() => navigate(`/events/${dl.eventSlug}`)}
                className="flex w-full items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-left text-xs"
              >
                <div>
                  <p className="font-bold text-slate-900">Deadline: {dl.title}</p>
                  <p className="text-slate-600">{dl.deadlineDate}</p>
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
