import { useMutation, useQuery } from "@tanstack/react-query";
import { CalendarPlus, ExternalLink, Kanban, List, MessageCircle, Plus } from "lucide-react";
import { useState } from "react";
import { formatWibDate, getTodayWib } from "../../shared/lib/wib";
import { TaskSideDrawer } from "../components/tasks/TaskSideDrawer";
import { Modal } from "../components/ui/Modal";
import { TaskStatusBadge } from "../components/ui/StatusBadge";
import { useToast } from "../components/ui/ToastProvider";
import { apiRequest, queryClient } from "../lib/api";
import { useAppSession } from "../lib/auth-context";
import { useRouter } from "../lib/router";

interface TaskListItem {
  id: string;
  eventId: string;
  eventCode: string;
  eventTitle: string;
  eventSlug: string;
  title: string;
  formatName: string | null;
  templateTitle: string | null;
  picUserId: string | null;
  picName: string | null;
  deadlineDate: string;
  status: string;
  effectiveStatus: string;
  urgencyLabel: string;
  submissionCanvaUrl: string | null;
  whatsappReminderUrl: string | null;
}

export function TasksWorkspacePage({ mode }: { mode: "mine" | "admin" }) {
  const { user, taxonomies, selectedYearId } = useAppSession();
  const { searchParams, navigate } = useRouter();
  const { toast } = useToast();

  const [viewMode, setViewMode] = useState<"table" | "kanban">("table");
  const [statusFilter, setStatusFilter] = useState("");
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(() =>
    searchParams.get("task"),
  );

  // Admin Create Event / Task modals
  const [createEventOpen, setCreateEventOpen] = useState(false);
  const [createTaskOpen, setCreateTaskOpen] = useState(false);

  const [evTitle, setEvTitle] = useState("");
  const [evCategoryId, setEvCategoryId] = useState("");
  const [evStartDate, setEvStartDate] = useState(() => getTodayWib());
  const [evEndDate, setEvEndDate] = useState(() => getTodayWib());
  const [evLocation, setEvLocation] = useState("SMP Negeri 1 Dawe Kudus");
  const [evPriority, setEvPriority] = useState<"normal" | "important" | "urgent">("normal");
  const [evDesc, setEvDesc] = useState("");

  const [taskEventId, setTaskEventId] = useState("");
  const [taskTitle, setTaskTitle] = useState("");
  const [taskFormatId, setTaskFormatId] = useState("");
  const [taskTemplateId, setTaskTemplateId] = useState("");
  const [taskPicId, setTaskPicId] = useState("");
  const [taskDeadline, setTaskDeadline] = useState(() => getTodayWib());
  const [taskNotes, setTaskNotes] = useState("");

  const isManager = user?.role === "super_admin" || user?.role === "coordinator";
  const isAdminMode = mode === "admin" && isManager;

  const queryParams = new URLSearchParams();
  if (!isAdminMode) queryParams.set("mine", "1");
  if (selectedYearId) queryParams.set("academicYearId", selectedYearId);
  if (statusFilter) queryParams.set("status", statusFilter);

  const { data: tasks, isLoading } = useQuery({
    queryKey: ["tasks-list", isAdminMode ? "admin" : "mine", selectedYearId, statusFilter],
    queryFn: () => apiRequest<TaskListItem[]>(`/api/tasks?${queryParams.toString()}`),
    enabled: Boolean(selectedYearId),
  });

  const { data: events } = useQuery({
    queryKey: ["events-list", selectedYearId],
    queryFn: () =>
      apiRequest<Array<{ id: string; code: string; title: string }>>(
        `/api/events?academicYearId=${encodeURIComponent(selectedYearId)}`,
      ),
    enabled: isAdminMode && Boolean(selectedYearId),
  });

  const { data: directory } = useQuery({
    queryKey: ["users-directory"],
    queryFn: () =>
      apiRequest<Array<{ id: string; name: string; role: string }>>("/api/users/directory"),
    enabled: isAdminMode,
  });

  const { data: templatesList } = useQuery({
    queryKey: ["templates-dropdown"],
    queryFn: () =>
      apiRequest<Array<{ id: string; code: string; title: string }>>("/api/templates?pageSize=60"),
    enabled: isAdminMode && createTaskOpen,
  });

  const createEventMutation = useMutation({
    mutationFn: () =>
      apiRequest("/api/events", {
        method: "POST",
        body: JSON.stringify({
          academicYearId: selectedYearId,
          categoryId: evCategoryId || parentCats[0]?.id,
          title: evTitle,
          description: evDesc,
          location: evLocation,
          startDate: evStartDate,
          endDate: evEndDate,
          priority: evPriority,
        }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["events-list"] });
      queryClient.invalidateQueries({ queryKey: ["calendar-view"] });
      setCreateEventOpen(false);
      setEvTitle("");
      setEvDesc("");
      toast("success", "Kegiatan baru ditambahkan.");
    },
    onError: (err: Error) => toast("error", "Gagal membuat kegiatan", err.message),
  });

  const createTaskMutation = useMutation({
    mutationFn: () =>
      apiRequest("/api/tasks", {
        method: "POST",
        body: JSON.stringify({
          eventId: taskEventId,
          title: taskTitle,
          formatId: taskFormatId || null,
          templateId: taskTemplateId || null,
          picUserId: taskPicId || null,
          deadlineDate: taskDeadline,
          notes: taskNotes,
        }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks-list"] });
      queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
      setCreateTaskOpen(false);
      setTaskTitle("");
      setTaskNotes("");
      toast("success", "Tugas desain baru ditambahkan & PIC diberitahu.");
    },
    onError: (err: Error) => toast("error", "Gagal menambah tugas", err.message),
  });

  const parentCats = (taxonomies?.categories ?? []).filter((c) => !c.parentId);

  const kanbanColumns: Array<{
    key: string;
    title: string;
    match: (t: TaskListItem) => boolean;
  }> = [
    { key: "todo", title: "⚪ Belum Dibuat", match: (t) => t.status === "todo" },
    { key: "in_progress", title: "🔵 Sedang Dikerjakan", match: (t) => t.status === "in_progress" },
    { key: "in_review", title: "🟡 Menunggu Review", match: (t) => t.status === "in_review" },
    { key: "done", title: "🟢 Selesai", match: (t) => t.status === "done" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            {isAdminMode ? "Kelola Kegiatan & Tugas Publikasi" : "Tugas Desain Saya (PIC)"}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {isAdminMode
              ? "Monitor seluruh progres checklist desain, review hasil Canva guru, dan kelola kegiatan sekolah."
              : "Daftar desain kegiatan yang ditugaskan kepada Anda. Klik tugas untuk submit link Canva."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdminMode ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setEvCategoryId(parentCats[0]?.id ?? "");
                  setCreateEventOpen(true);
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#0F2942] bg-white px-3.5 text-xs font-bold text-[#0F2942] hover:bg-slate-50"
              >
                <CalendarPlus className="h-4 w-4" /> + Kegiatan
              </button>
              <button
                type="button"
                onClick={() => {
                  setTaskEventId(events?.[0]?.id ?? "");
                  setCreateTaskOpen(true);
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#0F2942] px-4 text-xs font-bold text-white hover:bg-[#163A5F]"
              >
                <Plus className="h-4 w-4" /> + Tugas Desain
              </button>
            </>
          ) : null}

          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-bold ${
                viewMode === "table" ? "bg-[#0F2942] text-white" : "text-slate-600"
              }`}
            >
              <List className="h-3.5 w-3.5" /> Tabel
            </button>
            <button
              type="button"
              onClick={() => setViewMode("kanban")}
              className={`inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-bold ${
                viewMode === "kanban" ? "bg-[#0F2942] text-white" : "text-slate-600"
              }`}
            >
              <Kanban className="h-3.5 w-3.5" /> Kanban
            </button>
          </div>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { value: "", label: "Semua Status" },
          { value: "todo", label: "⚪ Belum Dibuat" },
          { value: "in_progress", label: "🔵 Sedang Dikerjakan" },
          { value: "in_review", label: "🟡 Menunggu Review" },
          { value: "done", label: "🟢 Selesai" },
          { value: "overdue", label: "🔴 Terlambat" },
        ].map((f) => (
          <button
            key={f.value}
            type="button"
            onClick={() => setStatusFilter(f.value)}
            className={`min-h-[36px] rounded-xl border px-3 text-xs font-bold transition ${
              statusFilter === f.value
                ? "border-[#0F2942] bg-[#0F2942] text-white"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="h-64 animate-pulse rounded-3xl bg-slate-200/70" />
      ) : !tasks?.length ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-600">
          {isAdminMode
            ? "Tidak ada tugas sesuai filter ini."
            : "Belum ada tugas desain yang ditugaskan kepada Anda."}
        </div>
      ) : viewMode === "kanban" ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {kanbanColumns.map((col) => {
            const colTasks = tasks.filter(col.match);
            return (
              <div
                key={col.key}
                className="flex flex-col rounded-2xl border border-slate-200 bg-slate-100/70 p-3"
              >
                <div className="flex items-center justify-between px-1 pb-2.5">
                  <h2 className="text-xs font-extrabold text-slate-800 uppercase">{col.title}</h2>
                  <span className="rounded-full bg-white px-2 py-0.5 text-xs font-bold text-slate-600">
                    {colTasks.length}
                  </span>
                </div>
                <div className="space-y-2.5">
                  {colTasks.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSelectedTaskId(t.id)}
                      className="block w-full rounded-xl border border-slate-200 bg-white p-3.5 text-left shadow-2xs transition hover:border-[#0F2942]/40 hover:shadow-sm"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-bold text-slate-500">
                          {t.eventCode}
                        </span>
                        {t.effectiveStatus === "overdue" ? (
                          <TaskStatusBadge status="overdue" />
                        ) : null}
                      </div>
                      <p className="mt-1 text-sm font-bold text-slate-900">{t.title}</p>
                      <p className="mt-0.5 truncate text-xs text-slate-500">{t.eventTitle}</p>
                      <div className="mt-3 flex items-center justify-between text-[11px] font-semibold text-slate-600">
                        <span>{t.picName ?? "Tanpa PIC"}</span>
                        <span className={t.effectiveStatus === "overdue" ? "text-rose-600" : ""}>
                          {formatWibDate(t.deadlineDate, "short")}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600 uppercase">
                <tr>
                  <th className="px-5 py-3">Tugas Desain</th>
                  <th className="px-4 py-3">Kegiatan</th>
                  <th className="px-4 py-3">PIC</th>
                  <th className="px-4 py-3">Deadline</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tasks.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3.5">
                      <button
                        type="button"
                        onClick={() => setSelectedTaskId(t.id)}
                        className="text-left font-bold text-slate-900 hover:text-[#1D4ED8] hover:underline"
                      >
                        {t.title}
                      </button>
                      {t.templateTitle ? (
                        <span className="block text-xs text-slate-500">
                          Template: {t.templateTitle}
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => navigate(`/events/${t.eventSlug}`)}
                        className="text-xs font-semibold text-[#1D4ED8] hover:underline"
                      >
                        {t.eventCode} — {t.eventTitle}
                      </button>
                    </td>
                    <td className="px-4 py-3.5 text-sm font-medium text-slate-700">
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
                        {t.submissionCanvaUrl ? (
                          <a
                            href={t.submissionCanvaUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            <ExternalLink className="h-3.5 w-3.5" /> Hasil
                          </a>
                        ) : null}
                        {isAdminMode && t.whatsappReminderUrl ? (
                          <a
                            href={t.whatsappReminderUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-50 px-2.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                          >
                            <MessageCircle className="h-3.5 w-3.5" /> WA
                          </a>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => setSelectedTaskId(t.id)}
                          className="h-8 rounded-lg bg-[#0F2942] px-3 text-xs font-semibold text-white hover:bg-[#163A5F]"
                        >
                          Buka
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <TaskSideDrawer taskId={selectedTaskId} onClose={() => setSelectedTaskId(null)} />

      {/* Admin Create Event Modal */}
      <Modal
        open={createEventOpen}
        onClose={() => setCreateEventOpen(false)}
        title="Tambah Kegiatan Sekolah"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createEventMutation.mutate();
          }}
          className="space-y-3.5"
        >
          <div>
            <label className="block text-xs font-bold text-slate-700">Nama Kegiatan</label>
            <input
              type="text"
              required
              value={evTitle}
              onChange={(e) => setEvTitle(e.target.value)}
              placeholder="Contoh: Class Meeting Semester 2"
              className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-slate-700">Kategori</label>
              <select
                value={evCategoryId}
                onChange={(e) => setEvCategoryId(e.target.value)}
                className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm"
              >
                {parentCats.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700">Prioritas</label>
              <select
                value={evPriority}
                onChange={(e) => setEvPriority(e.target.value as "normal" | "important" | "urgent")}
                className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm"
              >
                <option value="normal">Normal</option>
                <option value="important">Penting</option>
                <option value="urgent">Sangat Penting</option>
              </select>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-slate-700">Tanggal Mulai</label>
              <input
                type="date"
                required
                value={evStartDate}
                onChange={(e) => setEvStartDate(e.target.value)}
                className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700">Tanggal Selesai</label>
              <input
                type="date"
                required
                value={evEndDate}
                onChange={(e) => setEvEndDate(e.target.value)}
                className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700">Lokasi</label>
            <input
              type="text"
              value={evLocation}
              onChange={(e) => setEvLocation(e.target.value)}
              className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700">Deskripsi</label>
            <textarea
              rows={2}
              value={evDesc}
              onChange={(e) => setEvDesc(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 p-3 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateEventOpen(false)}
              className="min-h-[40px] rounded-xl border border-slate-200 px-4 text-sm font-semibold"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={createEventMutation.isPending}
              className="min-h-[40px] rounded-xl bg-[#0F2942] px-5 text-sm font-bold text-white"
            >
              Simpan Kegiatan
            </button>
          </div>
        </form>
      </Modal>

      {/* Admin Create Task Modal */}
      <Modal
        open={createTaskOpen}
        onClose={() => setCreateTaskOpen(false)}
        title="Tambah Tugas Kebutuhan Desain"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createTaskMutation.mutate();
          }}
          className="space-y-3.5"
        >
          <div>
            <label className="block text-xs font-bold text-slate-700">Kegiatan</label>
            <select
              required
              value={taskEventId}
              onChange={(e) => setTaskEventId(e.target.value)}
              className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm"
            >
              <option value="">-- Pilih Kegiatan --</option>
              {(events ?? []).map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.code} — {ev.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700">Nama Desain</label>
            <input
              type="text"
              required
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="Contoh: Banner Gerbang Utama"
              className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-slate-700">Format</label>
              <select
                value={taskFormatId}
                onChange={(e) => setTaskFormatId(e.target.value)}
                className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm"
              >
                <option value="">-- Opsional --</option>
                {(taxonomies?.formats ?? []).map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700">Template Rujukan</label>
              <select
                value={taskTemplateId}
                onChange={(e) => setTaskTemplateId(e.target.value)}
                className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm"
              >
                <option value="">-- Opsional --</option>
                {(templatesList ?? []).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.code} — {t.title}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-slate-700">
                PIC (Penanggung Jawab)
              </label>
              <select
                value={taskPicId}
                onChange={(e) => setTaskPicId(e.target.value)}
                className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm"
              >
                <option value="">-- Pilih Guru/Staf --</option>
                {(directory ?? []).map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700">Deadline (WIB)</label>
              <input
                type="date"
                required
                value={taskDeadline}
                onChange={(e) => setTaskDeadline(e.target.value)}
                className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700">Catatan</label>
            <textarea
              rows={2}
              value={taskNotes}
              onChange={(e) => setTaskNotes(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 p-3 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateTaskOpen(false)}
              className="min-h-[40px] rounded-xl border border-slate-200 px-4 text-sm font-semibold"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={createTaskMutation.isPending}
              className="min-h-[40px] rounded-xl bg-[#0F2942] px-5 text-sm font-bold text-white"
            >
              Simpan Tugas
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
