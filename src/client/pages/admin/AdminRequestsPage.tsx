import { useMutation, useQuery } from "@tanstack/react-query";
import { CheckCircle2, Clock, XCircle } from "lucide-react";
import { useState } from "react";
import { formatWibDate } from "../../../shared/lib/wib";
import { Modal } from "../../components/ui/Modal";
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
      toast("success", "Status request guru diperbarui & pengaju diberitahu.");
    },
    onError: (err: Error) => toast("error", "Gagal memproses request", err.message),
  });

  const openModal = (r: AdminRequestRow) => {
    setSelected(r);
    setStatus(r.status);
    setFulfilledTemplateId(r.fulfilledTemplateId ?? "");
    setAdminNotes(r.adminNotes ?? "");
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Antrean Request Template Guru</h1>
        <p className="mt-1 text-sm text-slate-600">
          Kelola permintaan template baru dari guru/staf SMP 1 Dawe agar semua usulan terlayani
          rapi.
        </p>
      </div>

      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xs">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-slate-500">Memuat antrean request...</div>
        ) : !requests?.length ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Belum ada request template dari guru.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600 uppercase">
                <tr>
                  <th className="px-5 py-3">Kode &amp; Kebutuhan</th>
                  <th className="px-4 py-3">Pengaju</th>
                  <th className="px-4 py-3">Target Tanggal</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {requests.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3.5">
                      <span className="font-mono text-xs font-bold text-slate-500">{r.code}</span>
                      <p className="font-bold text-slate-900">{r.title}</p>
                      <p className="text-xs text-slate-600">{r.description}</p>
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-slate-700">{r.requesterName}</td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">
                      {r.neededByDate ? formatWibDate(r.neededByDate, "short") : "-"}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          r.status === "fulfilled"
                            ? "bg-emerald-100 text-emerald-800"
                            : r.status === "in_progress"
                              ? "bg-blue-100 text-blue-800"
                              : r.status === "declined"
                                ? "bg-rose-100 text-rose-800"
                                : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {r.status === "fulfilled" ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : r.status === "declined" ? (
                          <XCircle className="h-3 w-3" />
                        ) : (
                          <Clock className="h-3 w-3" />
                        )}
                        {r.status === "fulfilled"
                          ? "Tersedia"
                          : r.status === "in_progress"
                            ? "Diproses"
                            : r.status === "declined"
                              ? "Ditolak"
                              : "Menunggu"}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => openModal(r)}
                        className="min-h-[36px] rounded-xl bg-[#0F2942] px-3.5 text-xs font-bold text-white hover:bg-[#163A5F]"
                      >
                        Proses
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
        title={`Proses Request ${selected?.code ?? ""}`}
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
            <label className="block text-xs font-bold text-slate-700">Status Request</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as AdminRequestRow["status"])}
              className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm"
            >
              <option value="pending">Menunggu</option>
              <option value="in_progress">Sedang Dibuat Admin</option>
              <option value="fulfilled">Sudah Tersedia di Katalog</option>
              <option value="declined">Ditolak / Dialihkan</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700">
              Tautkan Template Hasil (jika Sudah Tersedia)
            </label>
            <select
              value={fulfilledTemplateId}
              onChange={(e) => setFulfilledTemplateId(e.target.value)}
              className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm"
            >
              <option value="">-- Opsional --</option>
              {(templatesRes?.data ?? []).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.code} — {t.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700">Catatan untuk Guru</label>
            <textarea
              rows={3}
              value={adminNotes}
              onChange={(e) => setAdminNotes(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 p-3 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="min-h-[40px] rounded-xl border border-slate-200 px-4 text-sm font-semibold"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={resolveMutation.isPending}
              className="min-h-[40px] rounded-xl bg-[#0F2942] px-5 text-sm font-bold text-white"
            >
              Simpan Status
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
