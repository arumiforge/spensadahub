import { useMutation, useQuery } from "@tanstack/react-query";
import { DatabaseBackup, History, Play, RefreshCw, Save, Trash2, Upload } from "lucide-react";
import { useEffect, useState } from "react";
import { formatWibDate } from "../../../shared/lib/wib";
import type { SchoolPublicBrand } from "../../../shared/types/api";
import { PageHeader } from "../../components/ui/ConsolePrimitives";
import { useToast } from "../../components/ui/ToastProvider";
import { apiRequest, queryClient } from "../../lib/api";
import { useAppSession } from "../../lib/auth-context";
import { uploadBrandKitFile } from "../../lib/image-compressor";

interface AuditLogItem {
  id: string;
  actorName: string;
  action: string;
  entityType: string;
  summary: string;
  createdAt: string;
}

export function AdminSettingsPage() {
  const { refreshAuth } = useAppSession();
  const { toast } = useToast();

  const [form, setForm] = useState<SchoolPublicBrand | null>(null);
  const [rulesText, setRulesText] = useState("");
  const [newAssetTitle, setNewAssetTitle] = useState("");
  const [newAssetCategory, setNewAssetCategory] = useState<
    "logo" | "graphic_element" | "typography" | "guideline_doc"
  >("logo");
  const [newAssetDesc, setNewAssetDesc] = useState("");
  const [uploading, setUploading] = useState(false);

  const { data: brandData } = useQuery({
    queryKey: ["brand-kit"],
    queryFn: () =>
      apiRequest<{
        brand: SchoolPublicBrand;
        assets: Array<{ id: string; title: string; category: string }>;
      }>("/api/brand"),
  });

  const { data: logs } = useQuery({
    queryKey: ["audit-logs"],
    queryFn: () => apiRequest<AuditLogItem[]>("/api/system/audit-logs"),
  });

  useEffect(() => {
    if (!brandData?.brand) return;
    setForm(brandData.brand);
    setRulesText(brandData.brand.brandRules.join("\n"));
  }, [brandData]);

  const saveBrandMutation = useMutation({
    mutationFn: () => {
      if (!form) throw new Error("Data has not loaded yet.");
      return apiRequest("/api/brand/settings", {
        method: "PUT",
        body: JSON.stringify({
          ...form,
          brandRules: rulesText
            .split("\n")
            .map((r) => r.trim())
            .filter(Boolean),
        }),
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["brand-kit"] });
      await refreshAuth();
      toast("success", "School identity settings saved successfully.");
    },
    onError: (err: Error) => toast("error", "Failed to save settings", err.message),
  });

  const handleLogoUpload = async (file: File | undefined) => {
    if (!file || !form) return;
    setUploading(true);
    try {
      const res = await uploadBrandKitFile(file, "school_logo");
      setForm({ ...form, logoAssetId: res.assetId });
      toast("success", "School logo uploaded to R2. Click Save School Identity.");
    } catch (err) {
      toast("error", "Failed to upload logo", (err as Error).message);
    } finally {
      setUploading(false);
    }
  };

  const handleNewBrandAssetUpload = async (file: File | undefined) => {
    if (!file || !newAssetTitle.trim()) {
      toast("error", "Please enter a Brand Kit asset title first.");
      return;
    }
    setUploading(true);
    try {
      const uploaded = await uploadBrandKitFile(file, "brand_asset");
      await apiRequest("/api/brand/assets", {
        method: "POST",
        body: JSON.stringify({
          category: newAssetCategory,
          title: newAssetTitle.trim(),
          description: newAssetDesc.trim(),
          assetId: uploaded.assetId,
          downloadable: true,
        }),
      });
      setNewAssetTitle("");
      setNewAssetDesc("");
      queryClient.invalidateQueries({ queryKey: ["brand-kit"] });
      toast("success", "New Brand Kit asset added to R2.");
    } catch (err) {
      toast("error", "Failed to upload Brand Kit asset", (err as Error).message);
    } finally {
      setUploading(false);
    }
  };

  const deleteBrandAssetMutation = useMutation({
    mutationFn: (id: string) => apiRequest(`/api/brand/assets/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["brand-kit"] });
      toast("success", "Brand Kit asset deleted from D1 & R2.");
    },
  });

  const handleRestoreFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const res = await apiRequest<{ restoredCounts: number }>("/api/system/restore", {
        method: "POST",
        body: JSON.stringify(parsed),
      });
      queryClient.invalidateQueries();
      await refreshAuth();
      toast("success", `Restore completed! ${res.restoredCounts} entities processed.`);
    } catch (err) {
      toast("error", "Failed to restore JSON snapshot", (err as Error).message);
    }
  };

  const runCronMutation = useMutation({
    mutationFn: () =>
      apiRequest<{
        notificationsCreated: number;
        orphanAssetsRemoved: number;
        auditLogsRotated: number;
      }>("/api/system/run-maintenance", { method: "POST" }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({ queryKey: ["audit-logs"] });
      toast(
        "success",
        "Cron maintenance finished",
        `${res.notificationsCreated} reminders created, ${res.orphanAssetsRemoved} R2 objects cleaned up.`,
      );
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="SYSTEM / SETTINGS & BACKUP"
        title="School Settings, Brand Kit & Data Backup"
        description="Configure SMP Negeri 1 Dawe Kudus visual identity, manage Brand Kit files in R2, and download or restore JSON backup snapshots."
      />

      {/* School Identity Form */}
      {form ? (
        <section className="ds-panel space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EDEDED] pb-3">
            <h2 className="text-[15px] font-semibold text-[#0A0A0A]">School Visual Identity</h2>
            <label className="ds-btn-secondary cursor-pointer">
              <Upload className="h-3.5 w-3.5" />
              {uploading ? "Uploading..." : "Replace Official School Logo"}
              <input
                type="file"
                accept="image/svg+xml,image/png,image/webp"
                className="hidden"
                onChange={(e) => handleLogoUpload(e.target.files?.[0])}
              />
            </label>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <label className="ds-label">School Name</label>
              <input
                type="text"
                value={form.schoolName}
                onChange={(e) => setForm({ ...form, schoolName: e.target.value })}
                className="ds-input"
              />
            </div>
            <div>
              <label className="ds-label">Application Title</label>
              <input
                type="text"
                value={form.appTitle}
                onChange={(e) => setForm({ ...form, appTitle: e.target.value })}
                className="ds-input"
              />
            </div>
            <div>
              <label className="ds-label">Tagline</label>
              <input
                type="text"
                value={form.tagline}
                onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                className="ds-input"
              />
            </div>
            <div>
              <label className="ds-label">School Motto</label>
              <input
                type="text"
                value={form.motto}
                onChange={(e) => setForm({ ...form, motto: e.target.value })}
                className="ds-input"
              />
            </div>
            <div>
              <label className="ds-label">Official Website</label>
              <input
                type="url"
                placeholder="https://smp1dawekudus.sch.id"
                value={form.websiteUrl}
                onChange={(e) => setForm({ ...form, websiteUrl: e.target.value })}
                className="ds-input font-mono"
              />
            </div>
            <div>
              <label className="ds-label">Official Instagram Handle</label>
              <input
                type="text"
                placeholder="@smp1dawe"
                value={form.instagramHandle}
                onChange={(e) => setForm({ ...form, instagramHandle: e.target.value })}
                className="ds-input font-mono"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="ds-label">Official Instagram URL</label>
              <input
                type="url"
                placeholder="https://www.instagram.com/smp1dawe/"
                value={form.instagramUrl}
                onChange={(e) => setForm({ ...form, instagramUrl: e.target.value })}
                className="ds-input font-mono"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="ds-label">Official Hashtags</label>
              <input
                type="text"
                value={form.officialHashtags}
                onChange={(e) => setForm({ ...form, officialHashtags: e.target.value })}
                className="ds-input font-mono"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="ds-label">Brand Usage Rules (1 line per rule)</label>
              <textarea
                rows={4}
                value={rulesText}
                onChange={(e) => setRulesText(e.target.value)}
                className="ds-textarea"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={saveBrandMutation.isPending}
              onClick={() => saveBrandMutation.mutate()}
              className="ds-btn-primary"
            >
              <Save className="h-3.5 w-3.5" /> Save School Identity
            </button>
          </div>
        </section>
      ) : null}

      {/* Brand Kit R2 Asset Uploader */}
      <section className="ds-panel space-y-4 p-5">
        <div className="border-b border-[#EDEDED] pb-3">
          <h2 className="text-[15px] font-semibold text-[#0A0A0A]">
            Manage Brand Kit Download Assets (R2)
          </h2>
        </div>
        <div className="grid gap-2.5 rounded-md border border-[#E5E5E5] bg-[#FAFAFA] p-3.5 sm:grid-cols-4">
          <select
            value={newAssetCategory}
            onChange={(e) =>
              setNewAssetCategory(
                e.target.value as "logo" | "graphic_element" | "typography" | "guideline_doc",
              )
            }
            className="ds-select"
          >
            <option value="logo">Official Logo</option>
            <option value="graphic_element">Graphic Element / Pattern</option>
            <option value="guideline_doc">Guideline Document (PDF)</option>
          </select>
          <input
            type="text"
            placeholder="Asset Title (e.g., PNG Logo)"
            value={newAssetTitle}
            onChange={(e) => setNewAssetTitle(e.target.value)}
            className="ds-input"
          />
          <input
            type="text"
            placeholder="Short description"
            value={newAssetDesc}
            onChange={(e) => setNewAssetDesc(e.target.value)}
            className="ds-input"
          />
          <label className="ds-btn-primary cursor-pointer text-[12px]">
            <Upload className="h-3.5 w-3.5" /> Upload File
            <input
              type="file"
              accept=".svg,.png,.jpg,.webp,.pdf,.zip"
              className="hidden"
              onChange={(e) => handleNewBrandAssetUpload(e.target.files?.[0])}
            />
          </label>
        </div>

        <div className="divide-y divide-[#EDEDED] rounded-md border border-[#E0E0E0]">
          {(brandData?.assets ?? []).map((a) => (
            <div key={a.id} className="flex items-center justify-between px-4 py-2.5 text-[13px]">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-[#0A0A0A]">{a.title}</span>
                <span className="ds-code">{a.category}</span>
              </div>
              <button
                type="button"
                onClick={() => deleteBrandAssetMutation.mutate(a.id)}
                className="flex h-7 w-7 items-center justify-center rounded text-[#737373] transition-colors hover:bg-[#F2F2F2] hover:text-[#0A0A0A]"
                title="Delete asset"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Backup JSON & Cron Maintenance */}
      <section className="grid gap-5 md:grid-cols-2">
        <div className="ds-panel space-y-3 p-5">
          <div className="flex items-center gap-2">
            <DatabaseBackup className="h-4 w-4 text-[#0A0A0A]" />
            <h2 className="text-[15px] font-semibold text-[#0A0A0A]">
              Snapshot Backup &amp; JSON Restore
            </h2>
          </div>
          <p className="text-[13px] text-[#525252]">
            Download a complete backup of all templates, packs, events, tasks, and teacher accounts
            in 1 JSON file for safe storage in the school Google Drive.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <a href="/api/system/backup.json" className="ds-btn-primary">
              <DatabaseBackup className="h-3.5 w-3.5" /> Download JSON Snapshot
            </a>
            <label className="ds-btn-secondary cursor-pointer">
              <RefreshCw className="h-3.5 w-3.5" /> Restore from JSON File
              <input
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => handleRestoreFile(e.target.files?.[0])}
              />
            </label>
          </div>
        </div>

        <div className="ds-panel space-y-3 p-5">
          <h2 className="text-[15px] font-semibold text-[#0A0A0A]">
            Automated Maintenance (Cron 07:00 WIB)
          </h2>
          <p className="text-[13px] text-[#525252]">
            Runs automatically every day at 07:00 WIB to send H-3/H-1/Overdue reminders, clean up
            dangling R2 uploads, and rotate audit logs older than 365 days.
          </p>
          <button
            type="button"
            disabled={runCronMutation.isPending}
            onClick={() => runCronMutation.mutate()}
            className="ds-btn-secondary"
          >
            <Play className="h-3.5 w-3.5" /> Run Maintenance Check Now
          </button>
        </div>
      </section>

      {/* Audit Logs */}
      <section className="ds-panel overflow-hidden">
        <div className="flex items-center gap-2 border-b border-[#E5E5E5] px-5 py-3.5">
          <History className="h-4 w-4 text-[#0A0A0A]" />
          <h2 className="text-[15px] font-semibold text-[#0A0A0A]">Recent Activity Logs</h2>
        </div>
        <div className="max-h-80 divide-y divide-[#EDEDED] overflow-y-auto px-5 text-[13px]">
          {(logs ?? []).map((log) => (
            <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <div>
                <span className="font-semibold text-[#0A0A0A]">{log.actorName}</span>{" "}
                <span className="text-[#404040]">— {log.summary}</span>
                <span className="ds-code ml-2">{log.action}</span>
              </div>
              <span className="font-mono text-[11px] text-[#737373]">
                {formatWibDate(log.createdAt, "datetime")}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
