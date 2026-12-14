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
Budi Santoso S.Pd,budi.santoso@guru.smp.belajar.id,081234567890,Informatics & Publication,coordinator
Siti Aminah S.Pd,siti.aminah@guru.smp.belajar.id,085612345678,OSIS & Student Affairs,teacher`;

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
      toast("success", "User added to the SMP 1 Dawe whitelist.");
    },
    onError: (err: Error) => toast("error", "Failed to register user", err.message),
  });

  const updateRoleOrStatus = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<AdminUserRow> }) =>
      apiRequest(`/api/users/${id}`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      toast("success", "User details updated.");
    },
    onError: (err: Error) => toast("error", "Failed to update user", err.message),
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
    onError: (err: Error) => toast("error", "Failed to reset password", err.message),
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
          "Name,Email,Temporary Password",
          ...res.credentials.map((c) => `"${c.name}",${c.email},${c.tempPassword}`),
        ].join("\n");
        downloadTextFile("spensada-teacher-credentials.csv", csvCreds);
      }
      toast(
        "success",
        `${res.createdCount} teacher accounts imported (${res.skippedCount} duplicates skipped)`,
        "Temporary passwords have been downloaded automatically as a CSV file.",
      );
    },
    onError: (err: Error) => toast("error", "Failed to import teacher CSV", err.message),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="IAM / USERS & WHITELIST"
        title="User & Teacher Whitelist Management"
        description="Only emails registered on this page can sign in (via password or Google OAuth)."
        actions={
          <>
            <button type="button" onClick={() => setCsvOpen(true)} className="ds-btn-secondary">
              <FileSpreadsheet className="h-3.5 w-3.5" /> Import Teachers CSV
            </button>
            <button type="button" onClick={() => setCreateOpen(true)} className="ds-btn-primary">
              <UserPlus className="h-3.5 w-3.5" /> + Add User
            </button>
          </>
        }
      />

      <div className="ds-panel overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-[13.5px] text-[#737373]">Loading user list...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="ds-table">
              <thead>
                <tr>
                  <th>Name &amp; Unit</th>
                  <th>Email &amp; WhatsApp</th>
                  <th>Role</th>
                  <th>Workload</th>
                  <th>Status</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {(usersList ?? []).map((u) => (
                  <tr key={u.id}>
                    <td>
                      <p className="font-semibold text-[#0A0A0A]">{u.name}</p>
                      <p className="text-[12px] text-[#737373]">
                        {u.nipOrUnit || "Teacher / Staff"}
                      </p>
                    </td>
                    <td className="text-[12px]">
                      <p className="font-mono font-medium text-[#0A0A0A]">{u.email}</p>
                      <p className="font-mono text-[#737373]">WA: {u.whatsapp || "-"}</p>
                    </td>
                    <td>
                      <div className="flex flex-col items-start gap-1.5">
                        <RoleBadge role={u.role} />
                        <select
                          aria-label={`Change role for ${u.name}`}
                          value={u.role}
                          onChange={(e) =>
                            updateRoleOrStatus.mutate({
                              id: u.id,
                              patch: { role: e.target.value as UserRole },
                            })
                          }
                          className="ds-select min-h-[28px] w-auto px-2 text-[11.5px]"
                        >
                          <option value="teacher">Teacher &amp; Staff</option>
                          <option value="coordinator">Publication Coordinator</option>
                          <option value="super_admin">Super Admin</option>
                        </select>
                      </div>
                    </td>
                    <td className="font-mono text-[12px]">
                      <span className="font-semibold text-[#0A0A0A]">
                        {u.workload.active} active
                      </span>{" "}
                      <span className="text-[#A3A3A3]">•</span>{" "}
                      <span className="text-[#525252]">{u.workload.done} done</span>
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
                        {u.isActive ? "Active" : "Inactive"}
                      </button>
                    </td>
                    <td className="text-right">
                      <button
                        type="button"
                        onClick={() => resetPwMutation.mutate(u.id)}
                        className="ds-btn-secondary min-h-[30px] px-2.5 text-[12px]"
                      >
                        <KeyRound className="h-3 w-3" /> Reset Password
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
        title="Register Teacher / Staff Account"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="space-y-3.5"
        >
          <div>
            <label className="ds-label">Full Name &amp; Title</label>
            <input
              type="text"
              required
              placeholder="Example: Budi Santoso, S.Pd"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="ds-input"
            />
          </div>
          <div>
            <label className="ds-label">Whitelist Email</label>
            <input
              type="email"
              required
              placeholder="name@guru.smp.belajar.id or @gmail.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="ds-input"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="ds-label">WhatsApp Number</label>
              <input
                type="tel"
                placeholder="08xxx"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                className="ds-input"
              />
            </div>
            <div>
              <label className="ds-label">Subject / Unit</label>
              <input
                type="text"
                placeholder="e.g., Indonesian Language"
                value={nipOrUnit}
                onChange={(e) => setNipOrUnit(e.target.value)}
                className="ds-input"
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="ds-label">Access Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="ds-select"
              >
                <option value="teacher">Teacher &amp; Staff</option>
                <option value="coordinator">Publication Coordinator</option>
                <option value="super_admin">Super Admin</option>
              </select>
            </div>
            <div>
              <label className="ds-label">Initial Password (Optional)</label>
              <input
                type="password"
                minLength={8}
                placeholder="Min. 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="ds-input"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="ds-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={createMutation.isPending} className="ds-btn-primary">
              Save Account
            </button>
          </div>
        </form>
      </Modal>

      {/* Bulk CSV Import Teachers */}
      <Modal
        open={csvOpen}
        onClose={() => setCsvOpen(false)}
        title="Bulk Import Teachers & Staff via CSV"
        subtitle="Temporary passwords are generated automatically and downloaded as a CSV file upon completion."
      >
        <div className="space-y-4">
          <button
            type="button"
            onClick={() =>
              downloadTextFile("spensada-teacher-import-sample.csv", SAMPLE_TEACHERS_CSV)
            }
            className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#0A0A0A] underline"
          >
            <Download className="h-3.5 w-3.5" /> Download Sample Teacher CSV Template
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
              Cancel
            </button>
            <button
              type="button"
              disabled={!csvText.trim() || csvImportMutation.isPending}
              onClick={() => csvImportMutation.mutate()}
              className="ds-btn-primary"
            >
              {csvImportMutation.isPending ? "Importing..." : "Import Teacher List"}
            </button>
          </div>
        </div>
      </Modal>

      {/* Password Reset Result Modal */}
      <Modal
        open={Boolean(resetResult)}
        onClose={() => setResetResult(null)}
        title="New Temporary Password Generated"
        subtitle={resetResult?.email}
      >
        {resetResult ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-md border border-[#E0E0E0] bg-[#FAFAFA] p-4">
              <div>
                <p className="font-mono text-[11px] font-semibold text-[#737373] uppercase">
                  Temporary Password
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
                Copy
              </button>
            </div>

            {resetResult.whatsappSendUrl ? (
              <a
                href={resetResult.whatsappSendUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="ds-btn-primary min-h-[40px] w-full"
              >
                <MessageCircle className="h-4 w-4" /> Send Password Directly via WhatsApp
              </a>
            ) : (
              <p className="text-[12px] text-[#737373]">
                No WhatsApp number is set for this teacher; copy and send the temporary password
                above manually.
              </p>
            )}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
