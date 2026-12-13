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
      if (!form) throw new Error("Data belum dimuat.");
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
      toast("success", "Pengaturan identitas sekolah berhasil disimpan.");
    },
    onError: (err: Error) => toast("error", "Gagal menyimpan pengaturan", err.message),
  });

  const handleLogoUpload = async (file: File | undefined) => {
    if (!file || !form) return;
    setUploading(true);
    try {
      const res = await uploadBrandKitFile(file, "school_logo");
      setForm({ ...form, logoAssetId: res.assetId });
      toast("success", "Logo sekolah berhasil diunggah ke R2. Klik Simpan Identitas Sekolah.");
    } catch (err) {
      toast("error", "Gagal mengunggah logo", (err as Error).message);
    } finally {
      setUploading(false);
    }
  };

  const handleNewBrandAssetUpload = async (file: File | undefined) => {
    if (!file || !newAssetTitle.trim()) {
      toast("error", "Isi judul aset Brand Kit terlebih dahulu.");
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
      toast("success", "Aset Brand Kit baru ditambahkan ke R2.");
    } catch (err) {
      toast("error", "Gagal mengunggah aset Brand Kit", (err as Error).message);
    } finally {
      setUploading(false);
    }
  };

  const deleteBrandAssetMutation = useMutation({
    mutationFn: (id: string) => apiRequest(`/api/brand/assets/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["brand-kit"] });
      toast("success", "Aset Brand Kit dihapus dari D1 & R2.");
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
      toast("success", `Restore berhasil! ${res.restoredCounts} entitas diproses.`);
    } catch (err) {
      toast("error", "Gagal merestore snapshot JSON", (err as Error).message);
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
        "Pemeliharaan Cron selesai",
        `${res.notificationsCreated} pengingat dibuat, ${res.orphanAssetsRemoved} objek R2 dibersihkan.`,
      );
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="SYSTEM / SETTINGS & BACKUP"
        title="Pengaturan Sekolah, Brand Kit & Backup Data"
        description="Atur identitas visual SMP Negeri 1 Dawe Kudus, kelola file Brand Kit di R2, serta unduh atau restore snapshot backup JSON."
      />

      {/* School Identity Form */}
      {form ? (
        <section className="ds-panel space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EDEDED] pb-3">
            <h2 className="text-[15px] font-semibold text-[#0A0A0A]">Identitas Visual Sekolah</h2>
            <label className="ds-btn-secondary cursor-pointer">
              <Upload className="h-3.5 w-3.5" />
              {uploading ? "Mengunggah..." : "Ganti Logo Resmi Sekolah"}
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
              <label className="ds-label">Nama Sekolah</label>
              <input
                type="text"
                value={form.schoolName}
                onChange={(e) => setForm({ ...form, schoolName: e.target.value })}
                className="ds-input"
              />
            </div>
            <div>
              <label className="ds-label">Nama Aplikasi</label>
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
              <label className="ds-label">Motto Sekolah</label>
              <input
                type="text"
                value={form.motto}
                onChange={(e) => setForm({ ...form, motto: e.target.value })}
                className="ds-input"
              />
            </div>
            <div>
              <label className="ds-label">Website Resmi</label>
              <input
                type="url"
                placeholder="https://smp1dawekudus.sch.id"
                value={form.websiteUrl}
                onChange={(e) => setForm({ ...form, websiteUrl: e.target.value })}
                className="ds-input font-mono"
              />
            </div>
            <div>
              <label className="ds-label">Handle Instagram Resmi</label>
              <input
                type="text"
                placeholder="@smp1dawe"
                value={form.instagramHandle}
                onChange={(e) => setForm({ ...form, instagramHandle: e.target.value })}
                className="ds-input font-mono"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="ds-label">URL Instagram Resmi</label>
              <input
                type="url"
                placeholder="https://www.instagram.com/smp1dawe/"
                value={form.instagramUrl}
                onChange={(e) => setForm({ ...form, instagramUrl: e.target.value })}
                className="ds-input font-mono"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="ds-label">Hashtag Resmi</label>
              <input
                type="text"
                value={form.officialHashtags}
                onChange={(e) => setForm({ ...form, officialHashtags: e.target.value })}
                className="ds-input font-mono"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="ds-label">Aturan Penggunaan Brand (1 baris per aturan)</label>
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
              <Save className="h-3.5 w-3.5" /> Simpan Identitas Sekolah
            </button>
          </div>
        </section>
      ) : null}

      {/* Brand Kit R2 Asset Uploader */}
      <section className="ds-panel space-y-4 p-5">
        <div className="border-b border-[#EDEDED] pb-3">
          <h2 className="text-[15px] font-semibold text-[#0A0A0A]">
            Kelola Aset Unduhan Brand Kit (R2)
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
            <option value="logo">Logo Resmi</option>
            <option value="graphic_element">Elemen Grafis / Pattern</option>
            <option value="guideline_doc">Dokumen Pedoman (PDF)</option>
          </select>
          <input
            type="text"
            placeholder="Judul Aset (mis. Logo PNG)"
            value={newAssetTitle}
            onChange={(e) => setNewAssetTitle(e.target.value)}
            className="ds-input"
          />
          <input
            type="text"
            placeholder="Keterangan singkat"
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
                title="Hapus aset"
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
              Snapshot Backup &amp; Restore JSON
            </h2>
          </div>
          <p className="text-[13px] text-[#525252]">
            Unduh cadangan lengkap seluruh template, pack, kegiatan, tugas, dan daftar guru dalam 1
            file JSON untuk disimpan ke Google Drive sekolah.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <a href="/api/system/backup.json" className="ds-btn-primary">
              <DatabaseBackup className="h-3.5 w-3.5" /> Unduh Snapshot JSON
            </a>
            <label className="ds-btn-secondary cursor-pointer">
              <RefreshCw className="h-3.5 w-3.5" /> Restore dari File JSON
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
            Pemeliharaan Otomatis (Cron 07:00 WIB)
          </h2>
          <p className="text-[13px] text-[#525252]">
            Berjalan otomatis setiap hari pukul 07.00 WIB untuk mengirim pengingat
            H-3/H-1/Terlambat, membersihkan upload R2 gantung, dan merotasi log &gt;365 hari.
          </p>
          <button
            type="button"
            disabled={runCronMutation.isPending}
            onClick={() => runCronMutation.mutate()}
            className="ds-btn-secondary"
          >
            <Play className="h-3.5 w-3.5" /> Jalankan Cek Pemeliharaan Sekarang
          </button>
        </div>
      </section>

      {/* Audit Logs */}
      <section className="ds-panel overflow-hidden">
        <div className="flex items-center gap-2 border-b border-[#E5E5E5] px-5 py-3.5">
          <History className="h-4 w-4 text-[#0A0A0A]" />
          <h2 className="text-[15px] font-semibold text-[#0A0A0A]">Log Aktivitas Terbaru</h2>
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
