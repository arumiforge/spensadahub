import { useMutation, useQuery } from "@tanstack/react-query";
import { CalendarPlus, ExternalLink, Kanban, List, MessageCircle, Plus } from "lucide-react";
import { useState } from "react";
import { formatWibDate, getTodayWib } from "../../shared/lib/wib";
import { TaskSideDrawer } from "../components/tasks/TaskSideDrawer";
import { PageHeader } from "../components/ui/ConsolePrimitives";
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

  const parentCats = (taxonomies?.categories ?? []).filter((c) => !c.parentId);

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

  const kanbanColumns: Array<{
    key: string;
    title: string;
    match: (t: TaskListItem) => boolean;
  }> = [
    { key: "todo", title: "○ Belum Dibuat", match: (t) => t.status === "todo" },
    { key: "in_progress", title: "◐ Sedang Dikerjakan", match: (t) => t.status === "in_progress" },
    { key: "in_review", title: "◈ Menunggu Review", match: (t) => t.status === "in_review" },
    { key: "done", title: "● Selesai", match: (t) => t.status === "done" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={isAdminMode ? "OPERATIONS / TASK CONTROL" : "WORKSPACE / MY TASKS"}
        title={isAdminMode ? "Kelola Kegiatan & Tugas Publikasi" : "Tugas Desain Saya (PIC)"}
        description={
          isAdminMode
            ? "Monitor seluruh progres checklist desain, review hasil Canva guru, dan kelola kegiatan sekolah."
            : "Daftar desain kegiatan yang ditugaskan kepada Anda. Klik tugas untuk submit tautan Canva."
        }
        actions={
          <>
            {isAdminMode ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setEvCategoryId(parentCats[0]?.id ?? "");
                    setCreateEventOpen(true);
                  }}
                  className="ds-btn-secondary"
                >
                  <CalendarPlus className="h-3.5 w-3.5" /> + Kegiatan
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTaskEventId(events?.[0]?.id ?? "");
                    setCreateTaskOpen(true);
                  }}
                  className="ds-btn-primary"
                >
                  <Plus className="h-3.5 w-3.5" /> + Tugas Desain
                </button>
              </>
            ) : null}

            <div className="ds-segmented">
              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={viewMode === "table" ? "ds-seg-btn ds-seg-btn-active" : "ds-seg-btn"}
              >
                <List className="h-3.5 w-3.5" /> Tabel
              </button>
              <button
                type="button"
                onClick={() => setViewMode("kanban")}
                className={viewMode === "kanban" ? "ds-seg-btn ds-seg-btn-active" : "ds-seg-btn"}
              >
                <Kanban className="h-3.5 w-3.5" /> Kanban
              </button>
            </div>
          </>
        }
      />

      {/* Monochrome Filter Strip */}
      <div className="flex flex-wrap items-center gap-1.5">
        {[
          { value: "", label: "Semua Status" },
          { value: "todo", label: "○ Belum Dibuat" },
          { value: "in_progress", label: "◐ Sedang Dikerjakan" },
          { value: "in_review", label: "◈ Menunggu Review" },
          { value: "done", label: "● Selesai" },
          { value: "overdue", label: "! Terlambat" },
        ].map((f) => (
          <button
            key={f.value}
            type="button"
            onClick={() => setStatusFilter(f.value)}
            className={`min-h-[32px] rounded-md border px-3 text-[12px] font-medium transition-colors ${
              statusFilter === f.value
                ? "border-[#0A0A0A] bg-[#0A0A0A] font-semibold text-white"
                : "border-[#D4D4D4] bg-white text-[#404040] hover:border-[#0A0A0A] hover:text-[#0A0A0A]"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="h-64 animate-pulse rounded-lg border border-[#E0E0E0] bg-[#F2F2F2]" />
      ) : !tasks?.length ? (
        <div className="rounded-lg border border-dashed border-[#BDBDBD] bg-white p-10 text-center text-[13.5px] text-[#525252]">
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
                className="flex flex-col rounded-lg border border-[#E0E0E0] bg-[#F5F5F5] p-3"
              >
                <div className="flex items-center justify-between px-1 pb-2.5">
                  <h2 className="font-mono text-[11px] font-semibold tracking-wider text-[#262626] uppercase">
                    {col.title}
                  </h2>
                  <span className="rounded border border-[#D4D4D4] bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-[#0A0A0A]">
                    {colTasks.length}
                  </span>
                </div>
                <div className="space-y-2">
                  {colTasks.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSelectedTaskId(t.id)}
                      className="ds-card-hover block w-full p-3 text-left"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="ds-code">{t.eventCode}</span>
                        {t.effectiveStatus === "overdue" ? (
                          <TaskStatusBadge status="overdue" />
                        ) : null}
                      </div>
                      <p className="mt-1.5 text-[13.5px] font-semibold text-[#0A0A0A]">{t.title}</p>
                      <p className="mt-0.5 truncate text-[12px] text-[#737373]">{t.eventTitle}</p>
                      <div className="mt-3 flex items-center justify-between border-t border-[#EDEDED] pt-2 text-[11.5px] text-[#525252]">
                        <span>{t.picName ?? "Tanpa PIC"}</span>
                        <span
                          className={`font-mono ${
                            t.effectiveStatus === "overdue"
                              ? "font-semibold text-[#0A0A0A] underline"
                              : ""
                          }`}
                        >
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
        <div className="ds-panel overflow-hidden">
          <div className="overflow-x-auto">
            <table className="ds-table">
              <thead>
                <tr>
                  <th>Tugas Desain</th>
                  <th>Kegiatan</th>
                  <th>PIC</th>
                  <th>Deadline</th>
                  <th>Status</th>
                  <th className="text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {tasks.map((t) => (
                  <tr key={t.id}>
                    <td>
                      <button
                        type="button"
                        onClick={() => setSelectedTaskId(t.id)}
                        className="text-left font-semibold text-[#0A0A0A] hover:underline"
                      >
                        {t.title}
                      </button>
                      {t.templateTitle ? (
                        <span className="block text-[12px] text-[#737373]">
                          Template: {t.templateTitle}
                        </span>
                      ) : null}
                    </td>
                    <td>
                      <button
                        type="button"
                        onClick={() => navigate(`/events/${t.eventSlug}`)}
                        className="text-left text-[12.5px] font-medium text-[#0A0A0A] hover:underline"
                      >
                        <span className="ds-code mr-1">{t.eventCode}</span>
                        {t.eventTitle}
                      </button>
                    </td>
                    <td className="font-medium text-[#262626]">
                      {t.picName ?? "Belum ditetapkan"}
                    </td>
                    <td className="font-mono text-[12px] text-[#262626]">
                      {formatWibDate(t.deadlineDate, "short")}
                      <span className="block font-sans text-[11px] text-[#737373]">
                        {t.urgencyLabel}
                      </span>
                    </td>
                    <td>
                      <TaskStatusBadge status={t.effectiveStatus} />
                    </td>
                    <td className="text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {t.submissionCanvaUrl ? (
                          <a
                            href={t.submissionCanvaUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ds-btn-secondary min-h-[30px] px-2.5 text-[12px]"
                          >
                            <ExternalLink className="h-3 w-3" /> Hasil
                          </a>
                        ) : null}
                        {isAdminMode && t.whatsappReminderUrl ? (
                          <a
                            href={t.whatsappReminderUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ds-btn-secondary min-h-[30px] px-2.5 text-[12px]"
                          >
                            <MessageCircle className="h-3 w-3" /> WA
                          </a>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => setSelectedTaskId(t.id)}
                          className="ds-btn-primary min-h-[30px] px-3 text-[12px]"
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
            <label className="ds-label">Nama Kegiatan</label>
            <input
              type="text"
              required
              value={evTitle}
              onChange={(e) => setEvTitle(e.target.value)}
              placeholder="Contoh: Class Meeting Semester 2"
              className="ds-input"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="ds-label">Kategori</label>
              <select
                value={evCategoryId}
                onChange={(e) => setEvCategoryId(e.target.value)}
                className="ds-select"
              >
                {parentCats.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="ds-label">Prioritas</label>
              <select
                value={evPriority}
                onChange={(e) => setEvPriority(e.target.value as "normal" | "important" | "urgent")}
                className="ds-select"
              >
                <option value="normal">Normal</option>
                <option value="important">Penting</option>
                <option value="urgent">Sangat Penting</option>
              </select>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="ds-label">Tanggal Mulai</label>
              <input
                type="date"
                required
                value={evStartDate}
                onChange={(e) => setEvStartDate(e.target.value)}
                className="ds-input"
              />
            </div>
            <div>
              <label className="ds-label">Tanggal Selesai</label>
              <input
                type="date"
                required
                value={evEndDate}
                onChange={(e) => setEvEndDate(e.target.value)}
                className="ds-input"
              />
            </div>
          </div>
          <div>
            <label className="ds-label">Lokasi</label>
            <input
              type="text"
              value={evLocation}
              onChange={(e) => setEvLocation(e.target.value)}
              className="ds-input"
            />
          </div>
          <div>
            <label className="ds-label">Deskripsi</label>
            <textarea
              rows={2}
              value={evDesc}
              onChange={(e) => setEvDesc(e.target.value)}
              className="ds-textarea"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateEventOpen(false)}
              className="ds-btn-secondary"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={createEventMutation.isPending}
              className="ds-btn-primary"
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
            <label className="ds-label">Kegiatan</label>
            <select
              required
              value={taskEventId}
              onChange={(e) => setTaskEventId(e.target.value)}
              className="ds-select"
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
            <label className="ds-label">Nama Desain</label>
            <input
              type="text"
              required
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="Contoh: Banner Gerbang Utama"
              className="ds-input"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="ds-label">Format</label>
              <select
                value={taskFormatId}
                onChange={(e) => setTaskFormatId(e.target.value)}
                className="ds-select"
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
              <label className="ds-label">Template Rujukan</label>
              <select
                value={taskTemplateId}
                onChange={(e) => setTaskTemplateId(e.target.value)}
                className="ds-select"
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
              <label className="ds-label">PIC (Penanggung Jawab)</label>
              <select
                value={taskPicId}
                onChange={(e) => setTaskPicId(e.target.value)}
                className="ds-select"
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
              <label className="ds-label">Deadline (WIB)</label>
              <input
                type="date"
                required
                value={taskDeadline}
                onChange={(e) => setTaskDeadline(e.target.value)}
                className="ds-input"
              />
            </div>
          </div>
          <div>
            <label className="ds-label">Catatan</label>
            <textarea
              rows={2}
              value={taskNotes}
              onChange={(e) => setTaskNotes(e.target.value)}
              className="ds-textarea"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateTaskOpen(false)}
              className="ds-btn-secondary"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={createTaskMutation.isPending}
              className="ds-btn-primary"
            >
              Simpan Tugas
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
