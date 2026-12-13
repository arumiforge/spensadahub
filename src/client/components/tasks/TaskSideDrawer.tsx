import { useMutation, useQuery } from "@tanstack/react-query";
import { CheckCircle2, ExternalLink, Globe, MessageCircle, RotateCcw, Send } from "lucide-react";
import { useEffect, useState } from "react";
import { formatWibDate } from "../../../shared/lib/wib";
import { apiRequest, queryClient } from "../../lib/api";
import { useAppSession } from "../../lib/auth-context";
import { useRouter } from "../../lib/router";
import { Callout } from "../ui/ConsolePrimitives";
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
  const { user, brand } = useAppSession();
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
          <div className="h-24 animate-pulse rounded-md border border-[#E0E0E0] bg-[#F2F2F2]" />
          <div className="h-44 animate-pulse rounded-md border border-[#E0E0E0] bg-[#F2F2F2]" />
        </div>
      ) : (
        <div className="space-y-5">
          {/* Header summary */}
          <div className="ds-panel flex flex-wrap items-center justify-between gap-3 bg-[#FAFAFA] p-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <TaskStatusBadge status={task.effectiveStatus} />
                <span className="font-mono text-[11.5px] font-medium text-[#525252]">
                  Deadline: {formatWibDate(task.deadlineDate, "long")} ({task.urgencyLabel})
                </span>
              </div>
              <p className="text-[13px] text-[#404040]">
                PIC:{" "}
                <strong className="text-[#0A0A0A]">{task.picName ?? "Belum ditugaskan"}</strong>
                {task.formatName ? ` • Format: ${task.formatName}` : ""}
              </p>
            </div>

            {task.whatsappReminderUrl && isManager ? (
              <a
                href={task.whatsappReminderUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="ds-btn-secondary"
              >
                <MessageCircle className="h-3.5 w-3.5" /> Pengingat WA PIC
              </a>
            ) : null}
          </div>

          {/* Linked Master Template */}
          {task.templateTitle ? (
            <div className="ds-panel flex flex-wrap items-center justify-between gap-3 p-3.5">
              <div className="flex min-w-0 items-center gap-3">
                {task.templateThumbUrl ? (
                  <img
                    src={task.templateThumbUrl}
                    alt={task.templateTitle}
                    className="h-14 w-16 shrink-0 rounded border border-[#E5E5E5] bg-[#F5F5F5] object-contain p-1"
                  />
                ) : null}
                <div className="min-w-0">
                  <p className="font-mono text-[11px] font-medium text-[#737373]">
                    Template Rujukan ({task.templateCode})
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      if (task.templateSlug) navigate(`/templates/${task.templateSlug}`);
                    }}
                    className="truncate text-[13.5px] font-semibold text-[#0A0A0A] hover:underline"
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
                  className="ds-btn-primary min-h-[34px] text-[12px]"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> Buka Master Canva
                </a>
              ) : null}
            </div>
          ) : null}

          {/* Review Feedback Banner */}
          {task.reviewNotes ? (
            <Callout title="Catatan Review Terakhir">{task.reviewNotes}</Callout>
          ) : null}

          {/* PIC Submission & Progress Form */}
          {canEditProgress && task.status !== "done" && task.status !== "cancelled" ? (
            <div className="ds-panel space-y-3 p-4">
              <h3 className="text-[14px] font-semibold text-[#0A0A0A]">
                Progres &amp; Pengumpulan Hasil Canva PIC
              </h3>

              <div>
                <label className="ds-label">Tautan Hasil Edit Canva (Milik PIC)</label>
                <input
                  type="url"
                  placeholder="https://www.canva.com/design/..."
                  value={submissionUrl}
                  onChange={(e) => setSubmissionUrl(e.target.value)}
                  className="ds-input"
                />
              </div>

              <div>
                <label className="ds-label">Catatan Tugas</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="ds-textarea"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <select
                  value={nextStatus}
                  onChange={(e) =>
                    setNextStatus(e.target.value as "todo" | "in_progress" | "in_review")
                  }
                  className="ds-select w-auto font-medium"
                >
                  <option value="todo">○ Belum dibuat</option>
                  <option value="in_progress">◐ Sedang dikerjakan</option>
                  <option value="in_review">◈ Ajukan Review</option>
                </select>

                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={progressMutation.isPending}
                    onClick={() => progressMutation.mutate(undefined)}
                    className="ds-btn-secondary"
                  >
                    Simpan Progres
                  </button>
                  <button
                    type="button"
                    disabled={progressMutation.isPending}
                    onClick={() => progressMutation.mutate("in_review")}
                    className="ds-btn-primary"
                  >
                    Kirim untuk Review
                  </button>
                </div>
              </div>
            </div>
          ) : null}

          {/* Coordinator / Admin Review Controls */}
          {isManager && task.status !== "cancelled" ? (
            <div className="ds-panel space-y-3 bg-[#FAFAFA] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-[14px] font-semibold text-[#0A0A0A]">
                  Panel Review Koordinator / Admin
                </h3>
                {task.submissionCanvaUrl ? (
                  <a
                    href={task.submissionCanvaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ds-btn-secondary min-h-[30px] px-2.5 text-[12px]"
                  >
                    <ExternalLink className="h-3 w-3" /> Periksa Desain PIC
                  </a>
                ) : null}
              </div>

              <textarea
                rows={2}
                placeholder="Tuliskan apresiasi atau catatan revisi untuk Guru PIC..."
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                className="ds-textarea"
              />

              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  disabled={reviewMutation.isPending}
                  onClick={() => reviewMutation.mutate("request_revision")}
                  className="ds-btn-secondary"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Minta Revisi
                </button>
                <button
                  type="button"
                  disabled={reviewMutation.isPending}
                  onClick={() => reviewMutation.mutate("approve")}
                  className="ds-btn-primary"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Setujui (Selesai)
                </button>
              </div>
            </div>
          ) : null}

          {/* Publication Portfolio Record */}
          {(task.status === "done" || task.publishedUrl || task.printStatusNotes) &&
          canEditProgress ? (
            <div className="ds-panel space-y-3 bg-[#FAFAFA] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-1.5 text-[14px] font-semibold text-[#0A0A0A]">
                  <Globe className="h-4 w-4" /> Portofolio Hasil Tayang / Status Cetak
                </h3>
                <a
                  href={brand?.instagramUrl || "https://www.instagram.com/smp1dawe/"}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ds-btn-secondary min-h-[28px] px-2.5 font-mono text-[11px]"
                >
                  {brand?.instagramHandle || "@smp1dawe"} ↗
                </a>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <input
                  type="url"
                  placeholder="Link postingan IG (@smp1dawe) / web sekolah"
                  value={publishedUrl}
                  onChange={(e) => setPublishedUrl(e.target.value)}
                  className="ds-input"
                />
                <input
                  type="text"
                  placeholder="Status cetak (mis. Sudah dicetak 2 banner)"
                  value={printNotes}
                  onChange={(e) => setPrintNotes(e.target.value)}
                  className="ds-input"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={pubMutation.isPending}
                  onClick={() => pubMutation.mutate()}
                  className="ds-btn-primary"
                >
                  Simpan Portofolio Publikasi
                </button>
              </div>
            </div>
          ) : null}

          {/* Two-way Discussion & Activity History */}
          <div className="space-y-3 border-t border-[#E5E5E5] pt-4">
            <h3 className="text-[14px] font-semibold text-[#0A0A0A]">
              Riwayat Aktivitas &amp; Diskusi ({data.comments.length})
            </h3>
            <div className="space-y-2">
              {data.comments.map((cm) => (
                <div key={cm.id} className="rounded-md border border-[#E5E5E5] bg-[#FAFAFA] p-3">
                  <div className="flex items-center justify-between gap-2 text-[12px]">
                    <strong className="font-semibold text-[#0A0A0A]">{cm.authorName}</strong>
                    <span className="font-mono text-[11px] text-[#737373]">
                      {formatWibDate(cm.createdAt, "datetime")}
                    </span>
                  </div>
                  <p className="mt-1 text-[13px] text-[#404040]">{cm.message}</p>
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
                className="ds-input flex-1"
              />
              <button
                type="submit"
                disabled={commentMutation.isPending}
                className="ds-btn-primary shrink-0"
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
