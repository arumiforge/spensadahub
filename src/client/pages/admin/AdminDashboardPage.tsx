import { useQuery } from "@tanstack/react-query";
import { BarChart3, MessageCircle, Users } from "lucide-react";
import { useState } from "react";
import { formatWibDate } from "../../../shared/lib/wib";
import { TaskSideDrawer } from "../../components/tasks/TaskSideDrawer";
import { MetricStrip, PageHeader } from "../../components/ui/ConsolePrimitives";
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
    return <div className="h-96 animate-pulse rounded-lg border border-[#E0E0E0] bg-[#F2F2F2]" />;
  }

  const { stats, monthlyProgress, upcomingDeadlines, eventProgress, workload } = data;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="OPERATIONS / ANALYTICS"
        title="Dashboard Publikasi Sekolah"
        description={`Ringkasan status template, progres kegiatan TA ${data.academicYear?.name ?? ""}, dan antrean deadline (WIB: ${formatWibDate(data.todayWib, "long")}).`}
        actions={
          <>
            <button
              type="button"
              onClick={() => navigate("/admin/templates")}
              className="ds-btn-secondary"
            >
              Kelola Template
            </button>
            <button
              type="button"
              onClick={() => navigate("/admin/tasks")}
              className="ds-btn-primary"
            >
              Kelola Tugas &amp; Review
            </button>
          </>
        }
      />

      {/* Connected 10-Second KPI Strip */}
      <MetricStrip
        columns={4}
        items={[
          {
            label: "Template Aktif",
            value: stats.activeTemplates,
            sublabel: `Dari total ${stats.totalTemplates} template`,
            onClick: () => navigate("/admin/templates"),
          },
          {
            label: "Kegiatan Tahun Ini",
            value: stats.totalEvents,
            sublabel: `${stats.pendingRequests} request guru menunggu`,
            onClick: () => navigate("/admin/requests"),
          },
          {
            label: "Desain Aktif / Review",
            value: stats.activeDesignTasks,
            sublabel: `${stats.inReviewTasks} review • ${stats.doneTasks} selesai`,
            onClick: () => navigate("/admin/tasks"),
          },
          {
            label: "Tugas Terlambat",
            value: stats.overdueTasks,
            sublabel:
              stats.overdueTasks > 0 ? "Perlu pengingat PIC segera" : "Semua deadline terkendali",
            badge: stats.overdueTasks > 0 ? "PERLU TINDAKAN" : undefined,
            onClick: () => navigate("/admin/tasks"),
          },
        ]}
      />

      {/* Upcoming Deadlines + Monthly/Event Progress */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="ds-panel p-5 lg:col-span-6">
          <div className="flex items-center justify-between border-b border-[#EDEDED] pb-3">
            <h2 className="text-[15px] font-semibold text-[#0A0A0A]">Antrean Deadline Terdekat</h2>
            <button
              type="button"
              onClick={() => navigate("/admin/tasks")}
              className="text-[12px] font-semibold text-[#0A0A0A] hover:underline"
            >
              Semua Tugas →
            </button>
          </div>

          <div className="mt-3.5 space-y-2">
            {!upcomingDeadlines.length ? (
              <p className="rounded border border-[#E5E5E5] bg-[#FAFAFA] p-5 text-center text-[13px] text-[#737373]">
                Tidak ada deadline tertunda.
              </p>
            ) : (
              upcomingDeadlines.map((dl) => {
                const sym = dl.urgencyTone === "red" ? "●" : dl.urgencyTone === "amber" ? "◐" : "○";
                return (
                  <div
                    key={dl.taskId}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#E5E5E5] bg-[#FAFAFA] p-3 transition-colors hover:border-[#0A0A0A] hover:bg-white"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[11.5px] font-semibold text-[#0A0A0A]">
                          {sym} {dl.urgencyLabel}
                        </span>
                        <TaskStatusBadge status={dl.effectiveStatus} />
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedTaskId(dl.taskId)}
                        className="mt-1 block truncate text-left text-[13.5px] font-semibold text-[#0A0A0A] hover:underline"
                      >
                        {dl.title}
                      </button>
                      <p className="truncate text-[12px] text-[#525252]">
                        {dl.eventTitle} • PIC:{" "}
                        <strong className="text-[#0A0A0A]">{dl.picName}</strong>
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {dl.whatsappReminderUrl ? (
                        <a
                          href={dl.whatsappReminderUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ds-btn-secondary min-h-[30px] px-2.5 text-[12px]"
                        >
                          <MessageCircle className="h-3 w-3" /> WA PIC
                        </a>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => setSelectedTaskId(dl.taskId)}
                        className="ds-btn-primary min-h-[30px] px-3 text-[12px]"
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
        <div className="space-y-5 lg:col-span-6">
          <div className="ds-panel p-5">
            <div className="flex items-center justify-between border-b border-[#EDEDED] pb-3">
              <h2 className="flex items-center gap-2 text-[15px] font-semibold text-[#0A0A0A]">
                <BarChart3 className="h-4 w-4" /> Progress Publikasi Bulan Ini
              </h2>
              <span className="ds-code">{monthlyProgress.monthLabel}</span>
            </div>
            <div className="mt-4">
              <div className="flex items-center justify-between font-mono text-[12.5px] font-semibold text-[#0A0A0A]">
                <span>
                  {monthlyProgress.done}/{monthlyProgress.total} desain selesai bulan ini
                </span>
                <span>{monthlyProgress.pct}%</span>
              </div>
              <div className="ds-progress-track mt-2 h-2">
                <div className="ds-progress-fill" style={{ width: `${monthlyProgress.pct}%` }} />
              </div>
            </div>
          </div>

          <div className="ds-panel p-5">
            <div className="border-b border-[#EDEDED] pb-3">
              <h2 className="text-[15px] font-semibold text-[#0A0A0A]">
                Progress Berdasarkan Kegiatan
              </h2>
            </div>
            <div className="mt-4 space-y-3">
              {eventProgress.map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => navigate(`/events/${ev.slug}`)}
                  className="group block w-full text-left"
                >
                  <div className="flex items-center justify-between text-[12.5px] font-semibold">
                    <span className="truncate text-[#0A0A0A] group-hover:underline">
                      {ev.title}
                    </span>
                    <span className="ml-2 shrink-0 font-mono text-[11.5px] text-[#525252]">
                      {ev.doneTasks}/{ev.totalTasks} ({ev.progressPct}%)
                    </span>
                  </div>
                  <div className="ds-progress-track mt-1.5">
                    <div className="ds-progress-fill" style={{ width: `${ev.progressPct}%` }} />
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* PIC Workload Table */}
      <div className="ds-panel overflow-hidden">
        <div className="flex items-center gap-2 border-b border-[#E5E5E5] px-5 py-3.5">
          <Users className="h-4 w-4 text-[#0A0A0A]" />
          <h2 className="text-[15px] font-semibold text-[#0A0A0A]">
            Beban Kerja Penanggung Jawab (PIC)
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="ds-table">
            <thead>
              <tr>
                <th>Nama Guru / Staf</th>
                <th>Total Tugas</th>
                <th>Sedang Berjalan</th>
                <th>Selesai</th>
                <th>Terlambat</th>
              </tr>
            </thead>
            <tbody>
              {workload.map((w) => (
                <tr key={w.userId}>
                  <td className="font-semibold text-[#0A0A0A]">{w.name}</td>
                  <td className="font-mono text-[#262626] tabular-nums">{w.total}</td>
                  <td className="font-mono font-medium text-[#262626] tabular-nums">{w.active}</td>
                  <td className="font-mono font-medium text-[#0A0A0A] tabular-nums">{w.done}</td>
                  <td>
                    {w.overdue > 0 ? (
                      <span className="rounded bg-[#0A0A0A] px-2 py-0.5 font-mono text-[11px] font-semibold text-white">
                        {w.overdue}
                      </span>
                    ) : (
                      <span className="font-mono text-[#A3A3A3]">0</span>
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
