import { useMutation, useQuery } from "@tanstack/react-query";
import {
  CalendarDays,
  ExternalLink,
  Layers,
  MapPin,
  MessageCircle,
  Plus,
  User,
} from "lucide-react";
import { useState } from "react";
import { formatWibDate, formatWibRange } from "../../shared/lib/wib";
import { BackButton, Breadcrumb } from "../components/layout/AppShell";
import { TaskSideDrawer } from "../components/tasks/TaskSideDrawer";
import { Modal } from "../components/ui/Modal";
import { PriorityBadge, TaskStatusBadge } from "../components/ui/StatusBadge";
import { useToast } from "../components/ui/ToastProvider";
import { apiRequest, queryClient } from "../lib/api";
import { useAppSession } from "../lib/auth-context";
import { useRouter } from "../lib/router";

interface EventSummary {
  id: string;
  code: string;
  title: string;
  slug: string;
  description: string;
  location: string;
  startDate: string;
  endDate: string;
  priority: string;
  categoryName: string;
  picName: string | null;
  packTitle: string | null;
  totalTasks: number;
  doneTasks: number;
  overdueTasks: number;
  progressPct: number;
}

interface EventTaskRow {
  id: string;
  title: string;
  formatName: string | null;
  templateCode: string | null;
  templateTitle: string | null;
  templateSlug: string | null;
  templateCanvaUrl: string | null;
  picName: string | null;
  deadlineDate: string;
  status: string;
  effectiveStatus: string;
  urgencyLabel: string;
  submissionCanvaUrl: string | null;
  whatsappReminderUrl: string | null;
}

export function EventsPage() {
  const { selectedYearId, user } = useAppSession();
  const { navigate } = useRouter();
  const isManager = user?.role === "super_admin" || user?.role === "coordinator";

  const { data: events, isLoading } = useQuery({
    queryKey: ["events-list", selectedYearId],
    queryFn: () =>
      apiRequest<EventSummary[]>(
        `/api/events?academicYearId=${encodeURIComponent(selectedYearId)}`,
      ),
    enabled: Boolean(selectedYearId),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Kegiatan Sekolah</h1>
          <p className="mt-1 text-sm text-slate-600">
            Agenda sekolah beserta daftar kebutuhan desain, penanggung jawab (PIC), dan progresnya.
          </p>
        </div>
        {isManager ? (
          <button
            type="button"
            onClick={() => navigate("/admin/tasks")}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#0F2942] px-4 text-sm font-bold text-white hover:bg-[#163A5F]"
          >
            <Plus className="h-4 w-4" /> Kelola Kegiatan &amp; Tugas
          </button>
        ) : null}
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-48 animate-pulse rounded-2xl bg-slate-200/70" />
          ))}
        </div>
      ) : !events?.length ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
          Belum ada kegiatan pada tahun ajaran yang dipilih.
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {events.map((ev) => (
            <button
              key={ev.id}
              type="button"
              onClick={() => navigate(`/events/${ev.slug}`)}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 text-left transition hover:border-slate-300 hover:shadow-md"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-700">
                    {ev.code}
                  </span>
                  <PriorityBadge priority={ev.priority} />
                </div>

                <h2 className="mt-2.5 text-lg font-extrabold text-slate-900">{ev.title}</h2>
                <p className="mt-1 text-xs font-semibold text-[#1D4ED8]">{ev.categoryName}</p>
                <p className="mt-2 line-clamp-2 text-sm text-slate-600">{ev.description}</p>

                <div className="mt-3 space-y-1 text-xs text-slate-500">
                  <p className="flex items-center gap-1.5 font-semibold text-slate-700">
                    <CalendarDays className="h-3.5 w-3.5 text-[#0F2942]" />
                    {formatWibRange(ev.startDate, ev.endDate)}
                  </p>
                  <p className="flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5" /> {ev.location}
                  </p>
                </div>
              </div>

              <div className="mt-4 border-t border-slate-100 pt-3">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-slate-700">
                    {ev.doneTasks} / {ev.totalTasks} desain selesai
                  </span>
                  <span className={ev.overdueTasks > 0 ? "text-rose-600" : "text-[#0F2942]"}>
                    {ev.overdueTasks > 0 ? `${ev.overdueTasks} terlambat` : `${ev.progressPct}%`}
                  </span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-[#0F2942]"
                    style={{ width: `${ev.progressPct}%` }}
                  />
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function EventDetailPage({ idOrSlug }: { idOrSlug: string }) {
  const { user } = useAppSession();
  const { navigate } = useRouter();
  const { toast } = useToast();
  const isManager = user?.role === "super_admin" || user?.role === "coordinator";

  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [packModalOpen, setPackModalOpen] = useState(false);
  const [selectedPackId, setSelectedPackId] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["event-detail", idOrSlug],
    queryFn: () =>
      apiRequest<{ event: EventSummary & { academicYearName: string }; tasks: EventTaskRow[] }>(
        `/api/events/${encodeURIComponent(idOrSlug)}`,
      ),
  });

  const { data: packs } = useQuery({
    queryKey: ["template-packs"],
    queryFn: () => apiRequest<Array<{ id: string; code: string; title: string }>>("/api/packs"),
    enabled: isManager && packModalOpen,
  });

  const applyPackMutation = useMutation({
    mutationFn: () =>
      apiRequest(`/api/events/${data?.event.id}/apply-pack`, {
        method: "POST",
        body: JSON.stringify({ packId: selectedPackId, daysBeforeEvent: 3 }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["event-detail", idOrSlug] });
      setPackModalOpen(false);
      toast("success", "Checklist desain berhasil diterapkan dari Template Pack.");
    },
    onError: (err: Error) => toast("error", "Gagal menerapkan Template Pack", err.message),
  });

  if (isLoading) return <div className="h-80 animate-pulse rounded-3xl bg-slate-200/70" />;
  if (!data) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-white p-8 text-center">
        <p className="font-bold text-slate-900">Kegiatan tidak ditemukan.</p>
        <div className="mt-4">
          <BackButton to="/events" label="Kembali ke Kegiatan" />
        </div>
      </div>
    );
  }

  const { event, tasks } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Breadcrumb
          items={[
            { label: "Beranda", to: "/" },
            { label: "Kegiatan Sekolah", to: "/events" },
            { label: event.code },
          ]}
        />
        <BackButton to="/events" label="Semua Kegiatan" />
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-bold text-slate-700">
                {event.code}
              </span>
              <PriorityBadge priority={event.priority} />
              <span className="rounded-full bg-blue-50 px-3 py-0.5 text-xs font-bold text-blue-800">
                {event.categoryName}
              </span>
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900">{event.title}</h1>
            <p className="max-w-3xl text-sm text-slate-600">{event.description}</p>
            <div className="flex flex-wrap gap-4 pt-1 text-xs font-semibold text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="h-4 w-4 text-[#0F2942]" />
                {formatWibRange(event.startDate, event.endDate)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-[#0F2942]" />
                {event.location}
              </span>
              {event.picName ? (
                <span className="inline-flex items-center gap-1.5">
                  <User className="h-4 w-4 text-[#0F2942]" />
                  PIC Utama: {event.picName}
                </span>
              ) : null}
            </div>
          </div>

          {isManager ? (
            <button
              type="button"
              onClick={() => setPackModalOpen(true)}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#0F2942] bg-white px-4 text-xs font-bold text-[#0F2942] hover:bg-slate-50"
            >
              <Layers className="h-4 w-4" /> Terapkan dari Template Pack
            </button>
          ) : null}
        </div>

        <div className="mt-5 rounded-2xl bg-slate-50 p-4">
          <div className="flex items-center justify-between text-sm font-bold text-slate-800">
            <span>
              Progres Kebutuhan Desain: {event.doneTasks} / {event.totalTasks} selesai
            </span>
            <span>{event.progressPct}%</span>
          </div>
          <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-[#0F2942] transition-all"
              style={{ width: `${event.progressPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Checklist Table */}
      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xs">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-lg font-extrabold text-slate-900">Checklist Kebutuhan Desain</h2>
          <p className="text-xs text-slate-500">
            Klik baris tugas untuk membuka panel edit status, link hasil Canva, dan catatan revisi.
          </p>
        </div>

        {tasks.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Belum ada item kebutuhan desain untuk kegiatan ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600 uppercase">
                <tr>
                  <th className="px-5 py-3">Kebutuhan Desain</th>
                  <th className="px-4 py-3">Template Rujukan</th>
                  <th className="px-4 py-3">PIC</th>
                  <th className="px-4 py-3">Deadline</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tasks.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/80">
                    <td className="px-5 py-3.5 font-bold text-slate-900">
                      <button
                        type="button"
                        onClick={() => setSelectedTaskId(t.id)}
                        className="text-left hover:text-[#1D4ED8] hover:underline"
                      >
                        {t.title}
                      </button>
                      {t.formatName ? (
                        <span className="block text-xs font-normal text-slate-500">
                          {t.formatName}
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3.5">
                      {t.templateSlug ? (
                        <button
                          type="button"
                          onClick={() => navigate(`/templates/${t.templateSlug}`)}
                          className="text-xs font-semibold text-[#1D4ED8] hover:underline"
                        >
                          {t.templateCode} — {t.templateTitle}
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">Bebas / Kustom</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 font-medium text-slate-700">
                      {t.picName ?? "Belum ditetapkan"}
                    </td>
                    <td className="px-4 py-3.5 text-xs font-semibold text-slate-700">
                      {formatWibDate(t.deadlineDate, "short")}
                      <span className="block text-[11px] text-slate-500">{t.urgencyLabel}</span>
                    </td>
                    <td className="px-4 py-3.5">
                      <TaskStatusBadge status={t.effectiveStatus} />
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        {t.templateCanvaUrl ? (
                          <a
                            href={t.templateCanvaUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            <ExternalLink className="h-3.5 w-3.5" /> Canva
                          </a>
                        ) : null}
                        {isManager && t.whatsappReminderUrl ? (
                          <a
                            href={t.whatsappReminderUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-50 px-2.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                            title="Kirim Pengingat WhatsApp"
                          >
                            <MessageCircle className="h-3.5 w-3.5" /> WA
                          </a>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => setSelectedTaskId(t.id)}
                          className="h-8 rounded-lg bg-[#0F2942] px-3 text-xs font-semibold text-white hover:bg-[#163A5F]"
                        >
                          Detail
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <TaskSideDrawer taskId={selectedTaskId} onClose={() => setSelectedTaskId(null)} />

      <Modal
        open={packModalOpen}
        onClose={() => setPackModalOpen(false)}
        title="Terapkan Checklist dari Template Pack"
        subtitle="Otomatis membuat seluruh item kebutuhan desain dari paket template terpilih."
      >
        <div className="space-y-4">
          <select
            value={selectedPackId}
            onChange={(e) => setSelectedPackId(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-slate-200 px-3 text-sm"
          >
            <option value="">-- Pilih Template Pack --</option>
            {(packs ?? []).map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} — {p.title}
              </option>
            ))}
          </select>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPackModalOpen(false)}
              className="min-h-[40px] rounded-xl border border-slate-200 px-4 text-sm font-semibold"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={!selectedPackId || applyPackMutation.isPending}
              onClick={() => applyPackMutation.mutate()}
              className="min-h-[40px] rounded-xl bg-[#0F2942] px-5 text-sm font-bold text-white disabled:opacity-50"
            >
              {applyPackMutation.isPending ? "Menerapkan..." : "Buat Checklist Tugas"}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
