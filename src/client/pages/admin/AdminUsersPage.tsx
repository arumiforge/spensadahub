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
import { PageHeader } from "../../components/ui/ConsolePrimitives";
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
      <PageHeader
        eyebrow="IAM / USERS & WHITELIST"
        title="Manajemen Pengguna & Whitelist Guru"
        description="Hanya email yang terdaftar di halaman ini yang dapat masuk (via password atau Google OAuth)."
        actions={
          <>
            <button type="button" onClick={() => setCsvOpen(true)} className="ds-btn-secondary">
              <FileSpreadsheet className="h-3.5 w-3.5" /> Import CSV Guru
            </button>
            <button type="button" onClick={() => setCreateOpen(true)} className="ds-btn-primary">
              <UserPlus className="h-3.5 w-3.5" /> + Tambah Pengguna
            </button>
          </>
        }
      />

      <div className="ds-panel overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-[13.5px] text-[#737373]">Memuat daftar guru...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="ds-table">
              <thead>
                <tr>
                  <th>Nama &amp; Unit</th>
                  <th>Email &amp; WhatsApp</th>
                  <th>Role</th>
                  <th>Beban Tugas</th>
                  <th>Status</th>
                  <th className="text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {(usersList ?? []).map((u) => (
                  <tr key={u.id}>
                    <td>
                      <p className="font-semibold text-[#0A0A0A]">{u.name}</p>
                      <p className="text-[12px] text-[#737373]">{u.nipOrUnit || "Guru / Staf"}</p>
                    </td>
                    <td className="text-[12px]">
                      <p className="font-mono font-medium text-[#0A0A0A]">{u.email}</p>
                      <p className="font-mono text-[#737373]">WA: {u.whatsapp || "-"}</p>
                    </td>
                    <td>
                      <div className="flex flex-col items-start gap-1.5">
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
                          className="ds-select min-h-[28px] w-auto px-2 text-[11.5px]"
                        >
                          <option value="teacher">Guru &amp; Staf</option>
                          <option value="coordinator">Koordinator Publikasi</option>
                          <option value="super_admin">Super Admin</option>
                        </select>
                      </div>
                    </td>
                    <td className="font-mono text-[12px]">
                      <span className="font-semibold text-[#0A0A0A]">
                        {u.workload.active} aktif
                      </span>{" "}
                      <span className="text-[#A3A3A3]">•</span>{" "}
                      <span className="text-[#525252]">{u.workload.done} selesai</span>
                    </td>
                    <td>
                      <button
                        type="button"
                        onClick={() =>
                          updateRoleOrStatus.mutate({
                            id: u.id,
                            patch: { isActive: !u.isActive },
                          })
                        }
                        className={`rounded border px-2 py-0.5 font-mono text-[11px] font-medium ${
                          u.isActive
                            ? "border-[#0A0A0A] bg-[#0A0A0A] text-white"
                            : "border-[#D4D4D4] bg-[#FAFAFA] text-[#737373]"
                        }`}
                      >
                        {u.isActive ? "Aktif" : "Nonaktif"}
                      </button>
                    </td>
                    <td className="text-right">
                      <button
                        type="button"
                        onClick={() => resetPwMutation.mutate(u.id)}
                        className="ds-btn-secondary min-h-[30px] px-2.5 text-[12px]"
                      >
                        <KeyRound className="h-3 w-3" /> Reset Sandi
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
          <div>
            <label className="ds-label">Nama Lengkap &amp; Gelar</label>
            <input
              type="text"
              required
              placeholder="Contoh: Budi Santoso, S.Pd"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="ds-input"
            />
          </div>
          <div>
            <label className="ds-label">Email Whitelist</label>
            <input
              type="email"
              required
              placeholder="nama@guru.smp.belajar.id atau @gmail.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="ds-input"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="ds-label">Nomor WhatsApp</label>
              <input
                type="tel"
                placeholder="08xxx"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                className="ds-input"
              />
            </div>
            <div>
              <label className="ds-label">Mapel / Unit</label>
              <input
                type="text"
                placeholder="Mis. Bahasa Indonesia"
                value={nipOrUnit}
                onChange={(e) => setNipOrUnit(e.target.value)}
                className="ds-input"
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="ds-label">Role Akses</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="ds-select"
              >
                <option value="teacher">Guru &amp; Staf</option>
                <option value="coordinator">Koordinator Publikasi</option>
                <option value="super_admin">Super Admin</option>
              </select>
            </div>
            <div>
              <label className="ds-label">Password Awal (Opsional)</label>
              <input
                type="password"
                minLength={8}
                placeholder="Min. 8 karakter"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="ds-input"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="ds-btn-secondary">
              Batal
            </button>
            <button type="submit" disabled={createMutation.isPending} className="ds-btn-primary">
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
            className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#0A0A0A] underline"
          >
            <Download className="h-3.5 w-3.5" /> Unduh Contoh Format CSV Guru
          </button>
          <textarea
            rows={7}
            placeholder={SAMPLE_TEACHERS_CSV}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            className="ds-textarea font-mono text-[12px]"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCsvOpen(false)} className="ds-btn-secondary">
              Batal
            </button>
            <button
              type="button"
              disabled={!csvText.trim() || csvImportMutation.isPending}
              onClick={() => csvImportMutation.mutate()}
              className="ds-btn-primary"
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
            <div className="flex items-center justify-between rounded-md border border-[#E0E0E0] bg-[#FAFAFA] p-4">
              <div>
                <p className="font-mono text-[11px] font-semibold text-[#737373] uppercase">
                  Password Sementara
                </p>
                <p className="mt-0.5 font-mono text-[20px] font-semibold text-[#0A0A0A]">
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
                className="ds-btn-secondary"
              >
                {copiedPw ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                Salin
              </button>
            </div>

            {resetResult.whatsappSendUrl ? (
              <a
                href={resetResult.whatsappSendUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="ds-btn-primary min-h-[40px] w-full"
              >
                <MessageCircle className="h-4 w-4" /> Kirim Password Langsung ke WhatsApp Guru
              </a>
            ) : (
              <p className="text-[12px] text-[#737373]">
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
