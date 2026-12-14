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
import { PageHeader } from "../components/ui/ConsolePrimitives";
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
      <PageHeader
        eyebrow="OPERATIONS / AGENDA"
        title="School Events"
        description="School calendar events with design task checklists, assigned coordinators (PIC), and publication progress."
        actions={
          isManager ? (
            <button
              type="button"
              onClick={() => navigate("/admin/tasks")}
              className="ds-btn-primary"
            >
              <Plus className="h-3.5 w-3.5" /> Manage Events &amp; Tasks
            </button>
          ) : undefined
        }
      />

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="h-48 animate-pulse rounded-lg border border-[#E0E0E0] bg-[#F2F2F2]"
            />
          ))}
        </div>
      ) : !events?.length ? (
        <div className="ds-panel p-8 text-center text-[13.5px] text-[#525252]">
          No events scheduled for the selected academic year.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {events.map((ev) => (
            <button
              key={ev.id}
              type="button"
              onClick={() => navigate(`/events/${ev.slug}`)}
              className="ds-card-hover flex flex-col justify-between p-4 text-left"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="ds-code">{ev.code}</span>
                  <PriorityBadge priority={ev.priority} />
                </div>

                <h2 className="mt-2.5 text-[15.5px] font-semibold tracking-tight text-[#0A0A0A]">
                  {ev.title}
                </h2>
                <p className="mt-0.5 text-[12px] font-medium text-[#525252]">{ev.categoryName}</p>
                <p className="mt-2 line-clamp-2 text-[13px] text-[#525252]">{ev.description}</p>

                <div className="mt-3 space-y-1 text-[12px] text-[#525252]">
                  <p className="flex items-center gap-1.5 font-medium text-[#0A0A0A]">
                    <CalendarDays className="h-3.5 w-3.5 text-[#525252]" />
                    {formatWibRange(ev.startDate, ev.endDate)}
                  </p>
                  <p className="flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-[#737373]" /> {ev.location}
                  </p>
                </div>
              </div>

              <div className="mt-4 border-t border-[#EDEDED] pt-3">
                <div className="flex items-center justify-between font-mono text-[11.5px]">
                  <span className="text-[#404040]">
                    {ev.doneTasks}/{ev.totalTasks} designs done
                  </span>
                  <span
                    className={
                      ev.overdueTasks > 0
                        ? "rounded bg-[#0A0A0A] px-1.5 py-0.5 text-[10.5px] font-semibold text-white"
                        : "font-semibold text-[#0A0A0A]"
                    }
                  >
                    {ev.overdueTasks > 0 ? `${ev.overdueTasks} overdue` : `${ev.progressPct}%`}
                  </span>
                </div>
                <div className="ds-progress-track mt-1.5">
                  <div className="ds-progress-fill" style={{ width: `${ev.progressPct}%` }} />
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
      toast("success", "Design checklist applied from Template Pack.");
    },
    onError: (err: Error) => toast("error", "Failed to apply Template Pack", err.message),
  });

  if (isLoading) {
    return <div className="h-80 animate-pulse rounded-lg border border-[#E0E0E0] bg-[#F2F2F2]" />;
  }
  if (!data) {
    return (
      <div className="ds-panel p-8 text-center">
        <p className="font-semibold text-[#0A0A0A]">Event not found.</p>
        <div className="mt-4">
          <BackButton to="/events" label="Back to Events" />
        </div>
      </div>
    );
  }

  const { event, tasks } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E5E5] pb-3.5">
        <Breadcrumb
          items={[
            { label: "Overview", to: "/" },
            { label: "School Events", to: "/events" },
            { label: event.code },
          ]}
        />
        <BackButton to="/events" label="All Events" />
      </div>

      <div className="ds-panel p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="ds-code">{event.code}</span>
              <PriorityBadge priority={event.priority} />
              <span className="rounded border border-[#E0E0E0] bg-[#FAFAFA] px-2 py-0.5 text-[11.5px] font-medium text-[#404040]">
                {event.categoryName}
              </span>
            </div>
            <h1 className="text-[20px] font-semibold tracking-tight text-[#0A0A0A]">
              {event.title}
            </h1>
            <p className="max-w-3xl text-[13.5px] text-[#525252]">{event.description}</p>
            <div className="flex flex-wrap gap-4 pt-1 text-[12.5px] font-medium text-[#525252]">
              <span className="inline-flex items-center gap-1.5 text-[#0A0A0A]">
                <CalendarDays className="h-3.5 w-3.5 text-[#525252]" />
                {formatWibRange(event.startDate, event.endDate)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-[#737373]" />
                {event.location}
              </span>
              {event.picName ? (
                <span className="inline-flex items-center gap-1.5">
                  <User className="h-3.5 w-3.5 text-[#737373]" />
                  Lead PIC: <strong className="text-[#0A0A0A]">{event.picName}</strong>
                </span>
              ) : null}
            </div>
          </div>

          {isManager ? (
            <button
              type="button"
              onClick={() => setPackModalOpen(true)}
              className="ds-btn-secondary"
            >
              <Layers className="h-3.5 w-3.5" /> Apply from Template Pack
            </button>
          ) : null}
        </div>

        <div className="mt-5 rounded-md border border-[#E5E5E5] bg-[#FAFAFA] p-4">
          <div className="flex items-center justify-between font-mono text-[12.5px] font-semibold text-[#0A0A0A]">
            <span>
              Design Checklist Progress: {event.doneTasks}/{event.totalTasks} done
            </span>
            <span>{event.progressPct}%</span>
          </div>
          <div className="ds-progress-track mt-2">
            <div className="ds-progress-fill" style={{ width: `${event.progressPct}%` }} />
          </div>
        </div>
      </div>

      {/* Checklist Table */}
      <div className="ds-panel overflow-hidden">
        <div className="border-b border-[#E5E5E5] px-5 py-3.5">
          <h2 className="text-[15px] font-semibold text-[#0A0A0A]">
            Design Deliverables Checklist
          </h2>
          <p className="text-[12.5px] text-[#525252]">
            Click a task row to open the status drawer, Canva link submission, and revision notes.
          </p>
        </div>

        {tasks.length === 0 ? (
          <div className="p-8 text-center text-[13.5px] text-[#525252]">
            No design tasks added for this event yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="ds-table">
              <thead>
                <tr>
                  <th>Design Item</th>
                  <th>Reference Template</th>
                  <th>PIC</th>
                  <th>Deadline</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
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
                      {t.formatName ? (
                        <span className="block text-[12px] text-[#737373]">{t.formatName}</span>
                      ) : null}
                    </td>
                    <td>
                      {t.templateSlug ? (
                        <button
                          type="button"
                          onClick={() => navigate(`/templates/${t.templateSlug}`)}
                          className="text-left text-[12.5px] font-medium text-[#0A0A0A] underline-offset-2 hover:underline"
                        >
                          <span className="ds-code mr-1">{t.templateCode}</span>
                          {t.templateTitle}
                        </button>
                      ) : (
                        <span className="text-[12px] text-[#737373]">Free / Custom</span>
                      )}
                    </td>
                    <td className="font-medium text-[#262626]">{t.picName ?? "Unassigned"}</td>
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
                        {t.templateCanvaUrl ? (
                          <a
                            href={t.templateCanvaUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ds-btn-secondary min-h-[30px] px-2.5 text-[12px]"
                          >
                            <ExternalLink className="h-3 w-3" /> Canva
                          </a>
                        ) : null}
                        {isManager && t.whatsappReminderUrl ? (
                          <a
                            href={t.whatsappReminderUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ds-btn-secondary min-h-[30px] px-2.5 text-[12px]"
                            title="Send WhatsApp Reminder"
                          >
                            <MessageCircle className="h-3 w-3" /> WA
                          </a>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => setSelectedTaskId(t.id)}
                          className="ds-btn-primary min-h-[30px] px-3 text-[12px]"
                        >
                          Details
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
        title="Apply Checklist from Template Pack"
        subtitle="Automatically creates all design checklist items from the selected Template Pack."
      >
        <div className="space-y-4">
          <select
            value={selectedPackId}
            onChange={(e) => setSelectedPackId(e.target.value)}
            className="ds-select"
          >
            <option value="">-- Select Template Pack --</option>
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
              className="ds-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!selectedPackId || applyPackMutation.isPending}
              onClick={() => applyPackMutation.mutate()}
              className="ds-btn-primary"
            >
              {applyPackMutation.isPending ? "Applying..." : "Create Task Checklist"}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
