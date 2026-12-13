import { useMutation, useQuery } from "@tanstack/react-query";
import {
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  KeyRound,
  MessageCircle,
  UserPlus,
} from "lucide-react";
import { useState } from "react";
import type { UserRole } from "../../../shared/constants/school";
import { Modal } from "../../components/ui/Modal";
import { RoleBadge } from "../../components/ui/StatusBadge";
import { useToast } from "../../components/ui/ToastProvider";
import { apiRequest, queryClient } from "../../lib/api";
import { downloadTextFile, parseCsvRecords } from "../../lib/csv";

interface AdminUserRow {
  id: string;
  email: string;
  username: string | null;
  name: string;
  nipOrUnit: string | null;
  whatsapp: string | null;
  role: UserRole;
  isActive: boolean;
  hasPassword: boolean;
  hasGoogleLinked: boolean;
  workload: {
    total: number;
    active: number;
    done: number;
    overdue: number;
  };
}

const SAMPLE_TEACHERS_CSV = `name,email,whatsapp,nipOrUnit,role
Budi Santoso S.Pd,budi.santoso@guru.smp.belajar.id,081234567890,Informatika & Publikasi,coordinator
Siti Aminah S.Pd,siti.aminah@guru.smp.belajar.id,085612345678,OSIS & Kesiswaan,teacher`;

export function AdminUsersPage() {
  const { toast } = useToast();
  const [createOpen, setCreateOpen] = useState(false);
  const [csvOpen, setCsvOpen] = useState(false);
  const [csvText, setCsvText] = useState("");
  const [resetResult, setResetResult] = useState<{
    email: string;
    tempPassword: string;
    whatsappSendUrl: string | null;
  } | null>(null);
  const [copiedPw, setCopiedPw] = useState(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [nipOrUnit, setNipOrUnit] = useState("");
  const [role, setRole] = useState<UserRole>("teacher");
  const [password, setPassword] = useState("");

  const { data: usersList, isLoading } = useQuery({
    queryKey: ["admin-users"],
    queryFn: () => apiRequest<AdminUserRow[]>("/api/users"),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiRequest("/api/users", {
        method: "POST",
        body: JSON.stringify({
          name,
          email,
          whatsapp: whatsapp || null,
          nipOrUnit: nipOrUnit || null,
          role,
          password: password || undefined,
        }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      setCreateOpen(false);
      setName("");
      setEmail("");
      setWhatsapp("");
      setNipOrUnit("");
      setPassword("");
      toast("success", "Pengguna didaftarkan ke whitelist SMP 1 Dawe.");
    },
    onError: (err: Error) => toast("error", "Gagal mendaftarkan pengguna", err.message),
  });

  const updateRoleOrStatus = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<AdminUserRow> }) =>
      apiRequest(`/api/users/${id}`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      toast("success", "Data pengguna diperbarui.");
    },
    onError: (err: Error) => toast("error", "Gagal memperbarui", err.message),
  });

  const resetPwMutation = useMutation({
    mutationFn: (id: string) =>
      apiRequest<{
        userId: string;
        email: string;
        tempPassword: string;
        whatsappSendUrl: string | null;
      }>(`/api/users/${id}/reset-password`, { method: "POST" }),
    onSuccess: (res) => {
      setResetResult(res);
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: (err: Error) => toast("error", "Gagal reset password", err.message),
  });

  const csvImportMutation = useMutation({
    mutationFn: () => {
      const rows = parseCsvRecords(csvText).map((r) => ({
        name: r.name || "",
        email: r.email || "",
        whatsapp: r.whatsapp || "",
        nipOrUnit: r.niporunit || r.unit || "",
        role: (r.role === "coordinator" || r.role === "super_admin"
          ? r.role
          : "teacher") as UserRole,
      }));
      return apiRequest<{
        createdCount: number;
        skippedCount: number;
        credentials: Array<{ email: string; name: string; tempPassword: string }>;
      }>("/api/users/import-csv", {
        method: "POST",
        body: JSON.stringify({ rows }),
      });
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      setCsvOpen(false);
      setCsvText("");
      if (res.credentials.length > 0) {
        const csvCreds = [
          "Nama,Email,Password Sementara",
          ...res.credentials.map((c) => `"${c.name}",${c.email},${c.tempPassword}`),
        ].join("\n");
        downloadTextFile("kredensial-awal-guru-spensada.csv", csvCreds);
      }
      toast(
        "success",
        `${res.createdCount} akun guru diimpor (${res.skippedCount} duplikat dilewati)`,
        "Daftar password sementara otomatis diunduh sebagai CSV.",
      );
    },
    onError: (err: Error) => toast("error", "Gagal import CSV guru", err.message),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Manajemen Pengguna &amp; Whitelist Guru
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Hanya email yang terdaftar di halaman ini yang dapat masuk (via password atau Google
            OAuth).
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setCsvOpen(true)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <FileSpreadsheet className="h-4 w-4" /> Import CSV Guru
          </button>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#0F2942] px-4 text-xs font-bold text-white hover:bg-[#163A5F]"
          >
            <UserPlus className="h-4 w-4" /> + Tambah Pengguna
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xs">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-slate-500">Memuat daftar guru...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600 uppercase">
                <tr>
                  <th className="px-5 py-3">Nama &amp; Unit</th>
                  <th className="px-4 py-3">Email &amp; WhatsApp</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Beban Tugas</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(usersList ?? []).map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3.5">
                      <p className="font-bold text-slate-900">{u.name}</p>
                      <p className="text-xs text-slate-500">{u.nipOrUnit || "Guru / Staf"}</p>
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <p className="font-semibold text-slate-800">{u.email}</p>
                      <p className="text-slate-500">WA: {u.whatsapp || "-"}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-col gap-1">
                        <RoleBadge role={u.role} />
                        <select
                          aria-label={`Ubah role ${u.name}`}
                          value={u.role}
                          onChange={(e) =>
                            updateRoleOrStatus.mutate({
                              id: u.id,
                              patch: { role: e.target.value as UserRole },
                            })
                          }
                          className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs"
                        >
                          <option value="teacher">Guru &amp; Staf</option>
                          <option value="coordinator">Koordinator Publikasi</option>
                          <option value="super_admin">Super Admin</option>
                        </select>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <span className="font-semibold text-blue-700">{u.workload.active} aktif</span>{" "}
                      • <span className="text-emerald-700">{u.workload.done} selesai</span>
                    </td>
                    <td className="px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() =>
                          updateRoleOrStatus.mutate({
                            id: u.id,
                            patch: { isActive: !u.isActive },
                          })
                        }
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          u.isActive
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-200 text-slate-600"
                        }`}
                      >
                        {u.isActive ? "Aktif" : "Nonaktif"}
                      </button>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => resetPwMutation.mutate(u.id)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        <KeyRound className="h-3.5 w-3.5" /> Reset Sandi
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add User Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Daftarkan Akun Guru / Staf"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="space-y-3.5"
        >
          <input
            type="text"
            required
            placeholder="Nama Lengkap & Gelar"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm"
          />
          <input
            type="email"
            required
            placeholder="Email (mis. nama@guru.smp.belajar.id atau @gmail.com)"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm"
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="tel"
              placeholder="Nomor WhatsApp (08xxx)"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              className="min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm"
            />
            <input
              type="text"
              placeholder="Mapel / Unit (mis. Bahasa Indonesia)"
              value={nipOrUnit}
              onChange={(e) => setNipOrUnit(e.target.value)}
              className="min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
              className="min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm"
            >
              <option value="teacher">Guru &amp; Staf</option>
              <option value="coordinator">Koordinator Publikasi</option>
              <option value="super_admin">Super Admin</option>
            </select>
            <input
              type="password"
              minLength={8}
              placeholder="Password awal (opsional jika Google)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="min-h-[40px] rounded-xl border border-slate-200 px-4 text-sm font-semibold"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="min-h-[40px] rounded-xl bg-[#0F2942] px-5 text-sm font-bold text-white"
            >
              Simpan Akun
            </button>
          </div>
        </form>
      </Modal>

      {/* Bulk CSV Import Teachers */}
      <Modal
        open={csvOpen}
        onClose={() => setCsvOpen(false)}
        title="Import Massal Guru & Staf via CSV"
        subtitle="Password sementara dibuat otomatis dan diunduh sebagai file CSV setelah import selesai."
      >
        <div className="space-y-4">
          <button
            type="button"
            onClick={() => downloadTextFile("contoh-import-guru-spensada.csv", SAMPLE_TEACHERS_CSV)}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1D4ED8] hover:underline"
          >
            <Download className="h-3.5 w-3.5" /> Unduh Contoh Format CSV Guru
          </button>
          <textarea
            rows={7}
            placeholder={SAMPLE_TEACHERS_CSV}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            className="w-full rounded-xl border border-slate-200 p-3 font-mono text-xs"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCsvOpen(false)}
              className="min-h-[40px] rounded-xl border border-slate-200 px-4 text-sm font-semibold"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={!csvText.trim() || csvImportMutation.isPending}
              onClick={() => csvImportMutation.mutate()}
              className="min-h-[40px] rounded-xl bg-[#0F2942] px-5 text-sm font-bold text-white"
            >
              {csvImportMutation.isPending ? "Mengimpor..." : "Import Daftar Guru"}
            </button>
          </div>
        </div>
      </Modal>

      {/* Password Reset Result Modal */}
      <Modal
        open={Boolean(resetResult)}
        onClose={() => setResetResult(null)}
        title="Password Sementara Baru Dibuat"
        subtitle={resetResult?.email}
      >
        {resetResult ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div>
                <p className="text-xs font-semibold text-slate-500">Password Sementara</p>
                <p className="font-mono text-xl font-extrabold text-[#0F2942]">
                  {resetResult.tempPassword}
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(resetResult.tempPassword);
                  setCopiedPw(true);
                  window.setTimeout(() => setCopiedPw(false), 1800);
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold"
              >
                {copiedPw ? (
                  <Check className="h-4 w-4 text-emerald-600" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
                Salin
              </button>
            </div>

            {resetResult.whatsappSendUrl ? (
              <a
                href={resetResult.whatsappSendUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white hover:bg-emerald-700"
              >
                <MessageCircle className="h-4 w-4" /> Kirim Password Langsung ke WhatsApp Guru
              </a>
            ) : (
              <p className="text-xs text-slate-500">
                Nomor WhatsApp guru belum diisi; salin dan kirimkan password sementara di atas
                secara manual.
              </p>
            )}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
