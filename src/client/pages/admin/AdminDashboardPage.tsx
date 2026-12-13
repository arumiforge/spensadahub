import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  Clock,
  LayoutTemplate,
  MessageCircle,
  Users,
} from "lucide-react";
import { useState } from "react";
import { formatWibDate } from "../../../shared/lib/wib";
import { TaskSideDrawer } from "../../components/tasks/TaskSideDrawer";
import { TaskStatusBadge } from "../../components/ui/StatusBadge";
import { apiRequest } from "../../lib/api";
import { useAppSession } from "../../lib/auth-context";
import { useRouter } from "../../lib/router";

interface DashboardPayload {
  todayWib: string;
  academicYear: { id: string; name: string } | null;
  stats: {
    totalTemplates: number;
    activeTemplates: number;
    totalEvents: number;
    totalTasks: number;
    doneTasks: number;
    inProgressTasks: number;
    inReviewTasks: number;
    todoTasks: number;
    activeDesignTasks: number;
    overdueTasks: number;
    pendingRequests: number;
  };
  monthlyProgress: {
    monthLabel: string;
    total: number;
    done: number;
    pct: number;
  };
  upcomingDeadlines: Array<{
    taskId: string;
    title: string;
    eventId: string;
    eventTitle: string;
    eventSlug: string;
    picName: string;
    deadlineDate: string;
    effectiveStatus: string;
    urgencyLabel: string;
    urgencyTone: "red" | "amber" | "green" | "slate" | "blue";
    whatsappReminderUrl: string | null;
  }>;
  eventProgress: Array<{
    id: string;
    code: string;
    title: string;
    slug: string;
    startDate: string;
    categoryName: string;
    totalTasks: number;
    doneTasks: number;
    overdueTasks: number;
    progressPct: number;
  }>;
  workload: Array<{
    userId: string;
    name: string;
    role: string;
    total: number;
    active: number;
    done: number;
    overdue: number;
  }>;
}

export function AdminDashboardPage() {
  const { selectedYearId } = useAppSession();
  const { navigate } = useRouter();
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["admin-dashboard", selectedYearId],
    queryFn: () =>
      apiRequest<DashboardPayload>(
        `/api/admin/dashboard?academicYearId=${encodeURIComponent(selectedYearId)}`,
      ),
    enabled: Boolean(selectedYearId),
  });

  if (isLoading || !data) {
    return <div className="h-96 animate-pulse rounded-3xl bg-slate-200/70" />;
  }

  const { stats, monthlyProgress, upcomingDeadlines, eventProgress, workload } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Dashboard Publikasi Sekolah</h1>
          <p className="mt-1 text-sm text-slate-600">
            Ringkasan 10 detik: status template, progres kegiatan TA {data.academicYear?.name}, dan
            antrean deadline (WIB: {formatWibDate(data.todayWib, "long")}).
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => navigate("/admin/templates")}
            className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            Kelola Template
          </button>
          <button
            type="button"
            onClick={() => navigate("/admin/tasks")}
            className="min-h-[40px] rounded-xl bg-[#0F2942] px-4 text-xs font-bold text-white hover:bg-[#163A5F]"
          >
            Kelola Tugas &amp; Review
          </button>
        </div>
      </div>

      {/* 10-Second KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-bold uppercase">Template Aktif</span>
            <LayoutTemplate className="h-5 w-5 text-[#0F2942]" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">{stats.activeTemplates}</p>
          <p className="mt-1 text-xs text-slate-500">Dari total {stats.totalTemplates} template</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-bold uppercase">Kegiatan Tahun Ini</span>
            <CalendarDays className="h-5 w-5 text-[#1D4ED8]" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">{stats.totalEvents}</p>
          <p className="mt-1 text-xs text-slate-500">
            {stats.pendingRequests} request guru menunggu
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-bold uppercase">Desain Aktif / Review</span>
            <Clock className="h-5 w-5 text-amber-600" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">{stats.activeDesignTasks}</p>
          <p className="mt-1 text-xs text-slate-500">
            {stats.inReviewTasks} menunggu review • {stats.doneTasks} selesai
          </p>
        </div>

        <div
          className={`rounded-2xl border p-5 shadow-2xs ${
            stats.overdueTasks > 0
              ? "border-rose-200 bg-rose-50/70"
              : "border-emerald-200 bg-emerald-50/60"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase text-slate-700">Tugas Terlambat</span>
            {stats.overdueTasks > 0 ? (
              <AlertCircle className="h-5 w-5 text-rose-600" />
            ) : (
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            )}
          </div>
          <p
            className={`mt-2 text-3xl font-extrabold ${
              stats.overdueTasks > 0 ? "text-rose-700" : "text-emerald-700"
            }`}
          >
            {stats.overdueTasks}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            {stats.overdueTasks > 0 ? "Perlu pengingat PIC segera" : "Semua deadline terkendali"}
          </p>
        </div>
      </div>

      {/* Upcoming Deadlines + Monthly/Event Progress */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs lg:col-span-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-slate-900">Deadline Terdekat</h2>
            <button
              type="button"
              onClick={() => navigate("/admin/tasks")}
              className="text-xs font-bold text-[#1D4ED8] hover:underline"
            >
              Semua Tugas
            </button>
          </div>

          <div className="mt-4 space-y-2.5">
            {!upcomingDeadlines.length ? (
              <p className="rounded-xl bg-slate-50 p-5 text-center text-sm text-slate-500">
                Tidak ada deadline tertunda.
              </p>
            ) : (
              upcomingDeadlines.map((dl) => {
                const dot =
                  dl.urgencyTone === "red" ? "🔴" : dl.urgencyTone === "amber" ? "🟡" : "🟢";
                return (
                  <div
                    key={dl.taskId}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-extrabold text-slate-800">
                          {dot} {dl.urgencyLabel}
                        </span>
                        <TaskStatusBadge status={dl.effectiveStatus} />
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedTaskId(dl.taskId)}
                        className="mt-1 block truncate text-left text-sm font-bold text-slate-900 hover:text-[#1D4ED8]"
                      >
                        {dl.title}
                      </button>
                      <p className="truncate text-xs text-slate-500">
                        {dl.eventTitle} • PIC: <strong>{dl.picName}</strong>
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {dl.whatsappReminderUrl ? (
                        <a
                          href={dl.whatsappReminderUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-9 items-center gap-1 rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white hover:bg-emerald-700"
                        >
                          <MessageCircle className="h-3.5 w-3.5" /> WA PIC
                        </a>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => setSelectedTaskId(dl.taskId)}
                        className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-100"
                      >
                        Review
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Publication Progress Charts */}
        <div className="space-y-6 lg:col-span-6">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
                <BarChart3 className="h-5 w-5 text-[#0F2942]" /> Progress Publikasi Bulan Ini
              </h2>
              <span className="font-mono text-xs font-bold text-slate-500">
                {monthlyProgress.monthLabel}
              </span>
            </div>
            <div className="mt-4">
              <div className="flex items-center justify-between text-sm font-bold text-slate-800">
                <span>
                  {monthlyProgress.done} / {monthlyProgress.total} desain selesai bulan ini
                </span>
                <span>{monthlyProgress.pct}%</span>
              </div>
              <div className="mt-2 h-3 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-[#0F2942] transition-all"
                  style={{ width: `${monthlyProgress.pct}%` }}
                />
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs">
            <h2 className="text-lg font-extrabold text-slate-900">Progress Berdasarkan Kegiatan</h2>
            <div className="mt-4 space-y-3.5">
              {eventProgress.map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => navigate(`/events/${ev.slug}`)}
                  className="block w-full text-left group"
                >
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="truncate text-slate-800 group-hover:text-[#1D4ED8]">
                      {ev.title}
                    </span>
                    <span className="ml-2 shrink-0 text-slate-600">
                      {ev.doneTasks}/{ev.totalTasks} ({ev.progressPct}%)
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-[#1D4ED8] transition-all"
                      style={{ width: `${ev.progressPct}%` }}
                    />
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* PIC Workload Table */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs">
        <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
          <Users className="h-5 w-5 text-[#0F2942]" /> Beban Kerja Penanggung Jawab (PIC)
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-2.5">Nama Guru / Staf</th>
                <th className="px-4 py-2.5">Total Tugas</th>
                <th className="px-4 py-2.5">Sedang Berjalan</th>
                <th className="px-4 py-2.5">Selesai</th>
                <th className="px-4 py-2.5">Terlambat</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {workload.map((w) => (
                <tr key={w.userId}>
                  <td className="px-4 py-3 font-bold text-slate-900">{w.name}</td>
                  <td className="px-4 py-3">{w.total}</td>
                  <td className="px-4 py-3 text-blue-700 font-semibold">{w.active}</td>
                  <td className="px-4 py-3 text-emerald-700 font-semibold">{w.done}</td>
                  <td className="px-4 py-3">
                    {w.overdue > 0 ? (
                      <span className="rounded-full bg-rose-100 px-2 py-0.5 text-xs font-bold text-rose-700">
                        {w.overdue}
                      </span>
                    ) : (
                      <span className="text-slate-400">0</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <TaskSideDrawer taskId={selectedTaskId} onClose={() => setSelectedTaskId(null)} />
    </div>
  );
}
