import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { formatWibDate } from "../../../shared/lib/wib";
import { PageHeader } from "../../components/ui/ConsolePrimitives";
import { Modal } from "../../components/ui/Modal";
import { RequestStatusBadge } from "../../components/ui/StatusBadge";
import { useToast } from "../../components/ui/ToastProvider";
import { apiRequest, apiRequestWithMeta, queryClient } from "../../lib/api";

interface AdminRequestRow {
  id: string;
  code: string;
  title: string;
  eventName: string;
  requesterName: string;
  categoryName: string | null;
  formatName: string | null;
  neededByDate: string | null;
  description: string;
  status: "pending" | "in_progress" | "fulfilled" | "declined";
  fulfilledTemplateId: string | null;
  fulfilledTemplateCode: string | null;
  fulfilledTemplateTitle: string | null;
  adminNotes: string;
  createdAt: string;
}

export function AdminRequestsPage() {
  const { toast } = useToast();
  const [selected, setSelected] = useState<AdminRequestRow | null>(null);
  const [status, setStatus] = useState<AdminRequestRow["status"]>("in_progress");
  const [fulfilledTemplateId, setFulfilledTemplateId] = useState("");
  const [adminNotes, setAdminNotes] = useState("");

  const { data: requests, isLoading } = useQuery({
    queryKey: ["admin-requests"],
    queryFn: () => apiRequest<AdminRequestRow[]>("/api/requests"),
  });

  const { data: templatesRes } = useQuery({
    queryKey: ["admin-templates-all"],
    queryFn: () =>
      apiRequestWithMeta<Array<{ id: string; code: string; title: string }>>(
        "/api/templates?pageSize=60",
      ),
    enabled: Boolean(selected),
  });

  const resolveMutation = useMutation({
    mutationFn: () =>
      apiRequest(`/api/requests/${selected?.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          status,
          fulfilledTemplateId: fulfilledTemplateId || null,
          adminNotes,
        }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-requests"] });
      queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
      setSelected(null);
      toast("success", "Teacher request status updated & requester notified.");
    },
    onError: (err: Error) => toast("error", "Failed to process request", err.message),
  });

  const openModal = (r: AdminRequestRow) => {
    setSelected(r);
    setStatus(r.status);
    setFulfilledTemplateId(r.fulfilledTemplateId ?? "");
    setAdminNotes(r.adminNotes ?? "");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="OPERATIONS / REQUEST QUEUE"
        title="Teacher Template Request Queue"
        description="Manage new template requests from SMP Negeri 1 Dawe teachers and staff in a structured review workflow."
      />

      <div className="ds-panel overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-[13.5px] text-[#737373]">
            Loading request queue...
          </div>
        ) : !requests?.length ? (
          <div className="p-10 text-center text-[13.5px] text-[#737373]">
            No teacher template requests yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="ds-table">
              <thead>
                <tr>
                  <th>Code &amp; Request</th>
                  <th>Requester</th>
                  <th>Target Date</th>
                  <th>Status</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <span className="ds-code">{r.code}</span>
                      <p className="mt-1 font-semibold text-[#0A0A0A]">{r.title}</p>
                      <p className="text-[12.5px] text-[#525252]">{r.description}</p>
                    </td>
                    <td className="font-medium text-[#262626]">{r.requesterName}</td>
                    <td className="font-mono text-[12px] text-[#525252]">
                      {r.neededByDate ? formatWibDate(r.neededByDate, "short") : "-"}
                    </td>
                    <td>
                      <RequestStatusBadge status={r.status} />
                    </td>
                    <td className="text-right">
                      <button
                        type="button"
                        onClick={() => openModal(r)}
                        className="ds-btn-primary min-h-[32px] px-3 text-[12px]"
                      >
                        Process
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={`Process Request ${selected?.code ?? ""}`}
        subtitle={selected?.title}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            resolveMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label className="ds-label">Request Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as AdminRequestRow["status"])}
              className="ds-select"
            >
              <option value="pending">Pending</option>
              <option value="in_progress">In Progress by Admin</option>
              <option value="fulfilled">Available in Catalog</option>
              <option value="declined">Declined / Redirected</option>
            </select>
          </div>
          <div>
            <label className="ds-label">Link Fulfilled Template (if Available)</label>
            <select
              value={fulfilledTemplateId}
              onChange={(e) => setFulfilledTemplateId(e.target.value)}
              className="ds-select"
            >
              <option value="">-- Optional --</option>
              {(templatesRes?.data ?? []).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.code} — {t.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="ds-label">Notes for Teacher</label>
            <textarea
              rows={3}
              value={adminNotes}
              onChange={(e) => setAdminNotes(e.target.value)}
              className="ds-textarea"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setSelected(null)} className="ds-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={resolveMutation.isPending} className="ds-btn-primary">
              Save Status
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
