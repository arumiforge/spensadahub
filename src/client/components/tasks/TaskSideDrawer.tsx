import { useMutation, useQuery } from "@tanstack/react-query";
import { CheckCircle2, ExternalLink, Globe, MessageCircle, RotateCcw, Send } from "lucide-react";
import { useEffect, useState } from "react";
import { formatWibDate } from "../../../shared/lib/wib";
import { apiRequest, queryClient } from "../../lib/api";
import { useAppSession } from "../../lib/auth-context";
import { useRouter } from "../../lib/router";
import { SideDrawer } from "../ui/Modal";
import { TaskStatusBadge } from "../ui/StatusBadge";
import { useToast } from "../ui/ToastProvider";

interface TaskDetailPayload {
  task: {
    id: string;
    eventId: string;
    eventCode: string;
    eventTitle: string;
    eventSlug: string;
    title: string;
    formatName: string | null;
    templateCode: string | null;
    templateTitle: string | null;
    templateSlug: string | null;
    templateCanvaUrl: string | null;
    templateThumbUrl: string | null;
    picUserId: string | null;
    picName: string | null;
    picWhatsapp: string | null;
    whatsappReminderUrl: string | null;
    deadlineDate: string;
    status: string;
    effectiveStatus: string;
    urgencyLabel: string;
    notes: string;
    submissionCanvaUrl: string | null;
    reviewNotes: string | null;
    publishedUrl: string | null;
    printStatusNotes: string | null;
  };
  comments: Array<{
    id: string;
    authorName: string;
    authorRole: string;
    actionType: string;
    message: string;
    canvaUrlSnapshot: string | null;
    createdAt: string;
  }>;
}

export function TaskSideDrawer({
  taskId,
  onClose,
}: {
  taskId: string | null;
  onClose: () => void;
}) {
  const { user } = useAppSession();
  const { navigate } = useRouter();
  const { toast } = useToast();

  const [submissionUrl, setSubmissionUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [nextStatus, setNextStatus] = useState<"todo" | "in_progress" | "in_review">("in_progress");
  const [reviewNotes, setReviewNotes] = useState("");
  const [publishedUrl, setPublishedUrl] = useState("");
  const [printNotes, setPrintNotes] = useState("");
  const [commentText, setCommentText] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["task-detail", taskId],
    queryFn: () => apiRequest<TaskDetailPayload>(`/api/tasks/${taskId}`),
    enabled: Boolean(taskId),
  });

  useEffect(() => {
    if (!data?.task) return;
    setSubmissionUrl(data.task.submissionCanvaUrl ?? "");
    setNotes(data.task.notes ?? "");
    if (
      data.task.status === "todo" ||
      data.task.status === "in_progress" ||
      data.task.status === "in_review"
    ) {
      setNextStatus(data.task.status);
    }
    setPublishedUrl(data.task.publishedUrl ?? "");
    setPrintNotes(data.task.printStatusNotes ?? "");
  }, [data]);

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ["task-detail", taskId] });
    queryClient.invalidateQueries({ queryKey: ["tasks-list"] });
    queryClient.invalidateQueries({ queryKey: ["event-detail"] });
    queryClient.invalidateQueries({ queryKey: ["events-list"] });
    queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
    queryClient.invalidateQueries({ queryKey: ["my-tasks-badge"] });
  };

  const progressMutation = useMutation({
    mutationFn: (overrideStatus?: "todo" | "in_progress" | "in_review") =>
      apiRequest(`/api/tasks/${taskId}/progress`, {
        method: "POST",
        body: JSON.stringify({
          status: overrideStatus ?? nextStatus,
          submissionCanvaUrl: submissionUrl.trim() || null,
          notes,
        }),
      }),
    onSuccess: () => {
      invalidateAll();
      toast("success", "Progres tugas desain disimpan.");
    },
    onError: (err: Error) => toast("error", "Gagal menyimpan progres", err.message),
  });

  const reviewMutation = useMutation({
    mutationFn: (decision: "approve" | "request_revision") =>
      apiRequest(`/api/tasks/${taskId}/review`, {
        method: "POST",
        body: JSON.stringify({ decision, reviewNotes }),
      }),
    onSuccess: (_, decision) => {
      invalidateAll();
      setReviewNotes("");
      toast(
        "success",
        decision === "approve" ? "Tugas disetujui (Selesai)!" : "Catatan revisi dikirim ke PIC.",
      );
    },
    onError: (err: Error) => toast("error", "Gagal memproses review", err.message),
  });

  const pubMutation = useMutation({
    mutationFn: () =>
      apiRequest(`/api/tasks/${taskId}/publication`, {
        method: "POST",
        body: JSON.stringify({
          publishedUrl: publishedUrl.trim() || null,
          printStatusNotes: printNotes.trim(),
        }),
      }),
    onSuccess: () => {
      invalidateAll();
      toast("success", "Portofolio hasil tayang / cetak tersimpan.");
    },
    onError: (err: Error) => toast("error", "Gagal menyimpan portofolio", err.message),
  });

  const commentMutation = useMutation({
    mutationFn: () =>
      apiRequest(`/api/tasks/${taskId}/comments`, {
        method: "POST",
        body: JSON.stringify({ message: commentText }),
      }),
    onSuccess: () => {
      setCommentText("");
      queryClient.invalidateQueries({ queryKey: ["task-detail", taskId] });
    },
    onError: (err: Error) => toast("error", "Gagal mengirim komentar", err.message),
  });

  const task = data?.task;
  const isManager = user?.role === "super_admin" || user?.role === "coordinator";
  const canEditProgress = Boolean(isManager || (task && task.picUserId === user?.id));

  return (
    <SideDrawer
      open={Boolean(taskId)}
      onClose={onClose}
      title={task ? task.title : "Detail Tugas Desain"}
      subtitle={task ? `${task.eventCode} — ${task.eventTitle}` : undefined}
    >
      {isLoading || !task ? (
        <div className="space-y-3">
          <div className="h-24 animate-pulse rounded-2xl bg-slate-100" />
          <div className="h-44 animate-pulse rounded-2xl bg-slate-100" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Header summary */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <TaskStatusBadge status={task.effectiveStatus} />
                <span className="text-xs font-bold text-slate-600">
                  Deadline: {formatWibDate(task.deadlineDate, "long")} ({task.urgencyLabel})
                </span>
              </div>
              <p className="text-sm text-slate-700">
                PIC: <strong>{task.picName ?? "Belum ditugaskan"}</strong>
                {task.formatName ? ` • Format: ${task.formatName}` : ""}
              </p>
            </div>

            {task.whatsappReminderUrl && isManager ? (
              <a
                href={task.whatsappReminderUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-xs font-bold text-white hover:bg-emerald-700"
              >
                <MessageCircle className="h-4 w-4" /> Pengingat WA PIC
              </a>
            ) : null}
          </div>

          {/* Linked Master Template */}
          {task.templateTitle ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5">
              <div className="flex items-center gap-3 min-w-0">
                {task.templateThumbUrl ? (
                  <img
                    src={task.templateThumbUrl}
                    alt={task.templateTitle}
                    className="h-14 w-16 shrink-0 rounded-lg bg-slate-100 object-contain p-1"
                  />
                ) : null}
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-500">
                    Template Rujukan ({task.templateCode})
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      if (task.templateSlug) navigate(`/templates/${task.templateSlug}`);
                    }}
                    className="truncate text-sm font-bold text-[#0F2942] hover:underline"
                  >
                    {task.templateTitle}
                  </button>
                </div>
              </div>

              {task.templateCanvaUrl ? (
                <a
                  href={task.templateCanvaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#0F2942] px-3.5 text-xs font-bold text-white hover:bg-[#163A5F]"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> Buka Master Canva
                </a>
              ) : null}
            </div>
          ) : null}

          {/* Review Feedback Banner if exists */}
          {task.reviewNotes ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
              <p className="font-bold">Catatan Review Terakhir:</p>
              <p className="mt-1">{task.reviewNotes}</p>
            </div>
          ) : null}

          {/* PIC Submission & Progress Form */}
          {canEditProgress && task.status !== "done" && task.status !== "cancelled" ? (
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
              <h3 className="text-sm font-extrabold text-slate-900">
                Progres &amp; Pengumpulan Hasil Canva PIC
              </h3>

              <div>
                <label className="block text-xs font-bold text-slate-600">
                  Tautan Hasil Edit Canva (Milik PIC)
                </label>
                <input
                  type="url"
                  placeholder="https://www.canva.com/design/..."
                  value={submissionUrl}
                  onChange={(e) => setSubmissionUrl(e.target.value)}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm focus:border-[#0F2942] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600">Catatan Tugas</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 p-3 text-sm focus:border-[#0F2942] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <select
                  value={nextStatus}
                  onChange={(e) =>
                    setNextStatus(e.target.value as "todo" | "in_progress" | "in_review")
                  }
                  className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold"
                >
                  <option value="todo">⚪ Belum dibuat</option>
                  <option value="in_progress">🔵 Sedang dikerjakan</option>
                  <option value="in_review">🟡 Ajukan Review</option>
                </select>

                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={progressMutation.isPending}
                    onClick={() => progressMutation.mutate(undefined)}
                    className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-4 text-xs font-bold text-slate-800 hover:bg-slate-50"
                  >
                    Simpan Progres
                  </button>
                  <button
                    type="button"
                    disabled={progressMutation.isPending}
                    onClick={() => progressMutation.mutate("in_review")}
                    className="min-h-[40px] rounded-xl bg-[#0F2942] px-4 text-xs font-bold text-white hover:bg-[#163A5F]"
                  >
                    Kirim untuk Review
                  </button>
                </div>
              </div>
            </div>
          ) : null}

          {/* Coordinator / Admin Review Controls */}
          {isManager && task.status !== "cancelled" ? (
            <div className="space-y-3 rounded-2xl border border-blue-200 bg-blue-50/40 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold text-[#0F2942]">
                  Panel Review Koordinator / Admin
                </h3>
                {task.submissionCanvaUrl ? (
                  <a
                    href={task.submissionCanvaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#1D4ED8] hover:underline"
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> Periksa Desain PIC
                  </a>
                ) : null}
              </div>

              <textarea
                rows={2}
                placeholder="Tuliskan apresiasi atau catatan revisi untuk Guru PIC..."
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm focus:border-[#0F2942] focus:outline-none"
              />

              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  disabled={reviewMutation.isPending}
                  onClick={() => reviewMutation.mutate("request_revision")}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-amber-300 bg-white px-4 text-xs font-bold text-amber-800 hover:bg-amber-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Minta Revisi
                </button>
                <button
                  type="button"
                  disabled={reviewMutation.isPending}
                  onClick={() => reviewMutation.mutate("approve")}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Setujui (Selesai)
                </button>
              </div>
            </div>
          ) : null}

          {/* Publication Portfolio Record */}
          {(task.status === "done" || task.publishedUrl || task.printStatusNotes) &&
          canEditProgress ? (
            <div className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4">
              <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-emerald-900">
                <Globe className="h-4 w-4" /> Portofolio Hasil Tayang / Status Cetak
              </h3>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <input
                  type="url"
                  placeholder="Link Postingan IG / Web Sekolah (opsional)"
                  value={publishedUrl}
                  onChange={(e) => setPublishedUrl(e.target.value)}
                  className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-sm"
                />
                <input
                  type="text"
                  placeholder="Status cetak (mis. Sudah dicetak 2 banner)"
                  value={printNotes}
                  onChange={(e) => setPrintNotes(e.target.value)}
                  className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-sm"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={pubMutation.isPending}
                  onClick={() => pubMutation.mutate()}
                  className="min-h-[38px] rounded-xl bg-emerald-700 px-4 text-xs font-bold text-white hover:bg-emerald-800"
                >
                  Simpan Portofolio Publikasi
                </button>
              </div>
            </div>
          ) : null}

          {/* Two-way Discussion & Activity History */}
          <div className="space-y-3">
            <h3 className="text-sm font-extrabold text-slate-900">
              Riwayat Aktivitas &amp; Diskusi ({data.comments.length})
            </h3>
            <div className="space-y-2.5">
              {data.comments.map((cm) => (
                <div key={cm.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <strong className="text-slate-900">{cm.authorName}</strong>
                    <span className="text-slate-400">
                      {formatWibDate(cm.createdAt, "datetime")}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-700">{cm.message}</p>
                </div>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!commentText.trim()) return;
                commentMutation.mutate();
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                placeholder="Tulis komentar atau pertanyaan..."
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                className="min-h-[42px] flex-1 rounded-xl border border-slate-200 px-3 text-sm focus:border-[#0F2942] focus:outline-none"
              />
              <button
                type="submit"
                disabled={commentMutation.isPending}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#0F2942] px-4 text-xs font-bold text-white hover:bg-[#163A5F]"
              >
                <Send className="h-3.5 w-3.5" /> Kirim
              </button>
            </form>
          </div>
        </div>
      )}
    </SideDrawer>
  );
}
