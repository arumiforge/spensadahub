import { useMutation, useQuery } from "@tanstack/react-query";
import { DatabaseBackup, History, Play, RefreshCw, Save, Trash2, Upload } from "lucide-react";
import { useEffect, useState } from "react";
import { formatWibDate } from "../../../shared/lib/wib";
import type { SchoolPublicBrand } from "../../../shared/types/api";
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
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          Pengaturan Sekolah, Brand Kit &amp; Backup Data
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Atur identitas visual SMP Negeri 1 Dawe Kudus, kelola file Brand Kit di R2, serta unduh
          atau restore snapshot backup JSON.
        </p>
      </div>

      {/* School Identity Form */}
      {form ? (
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-extrabold text-slate-900">Identitas Visual Sekolah</h2>
            <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 text-xs font-bold text-slate-700 hover:bg-slate-50">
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

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-slate-700">Nama Sekolah</label>
              <input
                type="text"
                value={form.schoolName}
                onChange={(e) => setForm({ ...form, schoolName: e.target.value })}
                className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700">Nama Aplikasi</label>
              <input
                type="text"
                value={form.appTitle}
                onChange={(e) => setForm({ ...form, appTitle: e.target.value })}
                className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700">Tagline</label>
              <input
                type="text"
                value={form.tagline}
                onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700">Motto Sekolah</label>
              <input
                type="text"
                value={form.motto}
                onChange={(e) => setForm({ ...form, motto: e.target.value })}
                className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 px-3 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700">Hashtag Resmi</label>
              <input
                type="text"
                value={form.officialHashtags}
                onChange={(e) => setForm({ ...form, officialHashtags: e.target.value })}
                className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 px-3 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700">
                Aturan Penggunaan Brand (1 baris per aturan)
              </label>
              <textarea
                rows={4}
                value={rulesText}
                onChange={(e) => setRulesText(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 p-3 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={saveBrandMutation.isPending}
              onClick={() => saveBrandMutation.mutate()}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#0F2942] px-5 text-sm font-bold text-white hover:bg-[#163A5F]"
            >
              <Save className="h-4 w-4" /> Simpan Identitas Sekolah
            </button>
          </div>
        </section>
      ) : null}

      {/* Brand Kit R2 Asset Uploader */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs space-y-4">
        <h2 className="text-lg font-extrabold text-slate-900">
          Kelola Aset Unduhan Brand Kit (R2)
        </h2>
        <div className="grid gap-3 rounded-2xl bg-slate-50 p-4 sm:grid-cols-4">
          <select
            value={newAssetCategory}
            onChange={(e) =>
              setNewAssetCategory(
                e.target.value as "logo" | "graphic_element" | "typography" | "guideline_doc",
              )
            }
            className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-sm"
          >
            <option value="logo">Logo Resmi</option>
            <option value="graphic_element">Elemen Grafis / Pattern</option>
            <option value="guideline_doc">Dokumen Pedoman (PDF)</option>
          </select>
          <input
            type="text"
            placeholder="Judul Aset (mis. Logo PNG Transparan)"
            value={newAssetTitle}
            onChange={(e) => setNewAssetTitle(e.target.value)}
            className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-sm"
          />
          <input
            type="text"
            placeholder="Keterangan singkat"
            value={newAssetDesc}
            onChange={(e) => setNewAssetDesc(e.target.value)}
            className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-sm"
          />
          <label className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] px-4 text-xs font-bold text-white">
            <Upload className="h-3.5 w-3.5" /> Upload File (SVG/PNG/PDF)
            <input
              type="file"
              accept=".svg,.png,.jpg,.webp,.pdf,.zip"
              className="hidden"
              onChange={(e) => handleNewBrandAssetUpload(e.target.files?.[0])}
            />
          </label>
        </div>

        <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200">
          {(brandData?.assets ?? []).map((a) => (
            <div key={a.id} className="flex items-center justify-between px-4 py-3 text-sm">
              <div>
                <span className="font-bold text-slate-900">{a.title}</span>{" "}
                <span className="text-xs text-slate-500">({a.category})</span>
              </div>
              <button
                type="button"
                onClick={() => deleteBrandAssetMutation.mutate(a.id)}
                className="text-rose-600 hover:text-rose-800"
                title="Hapus aset"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Backup JSON & Cron Maintenance */}
      <section className="grid gap-6 md:grid-cols-2">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs space-y-3">
          <div className="flex items-center gap-2">
            <DatabaseBackup className="h-5 w-5 text-[#0F2942]" />
            <h2 className="text-lg font-extrabold text-slate-900">
              Snapshot Backup &amp; Restore JSON
            </h2>
          </div>
          <p className="text-sm text-slate-600">
            Unduh cadangan lengkap seluruh template, pack, kegiatan, tugas, dan daftar guru dalam 1
            file JSON untuk disimpan ke Google Drive sekolah.
          </p>
          <div className="flex flex-wrap gap-2.5 pt-2">
            <a
              href="/api/system/backup.json"
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#0F2942] px-4 text-xs font-bold text-white hover:bg-[#163A5F]"
            >
              <DatabaseBackup className="h-4 w-4" /> Unduh Snapshot Backup (JSON)
            </a>
            <label className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-xs font-bold text-slate-800 hover:bg-slate-50">
              <RefreshCw className="h-4 w-4" /> Restore dari File JSON
              <input
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => handleRestoreFile(e.target.files?.[0])}
              />
            </label>
          </div>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs space-y-3">
          <h2 className="text-lg font-extrabold text-slate-900">
            Pemeliharaan Otomatis (Cron 07:00 WIB)
          </h2>
          <p className="text-sm text-slate-600">
            Berjalan otomatis setiap hari pukul 07.00 WIB untuk mengirim pengingat
            H-3/H-1/Terlambat, membersihkan upload R2 gantung, dan merotasi log &gt;365 hari.
          </p>
          <button
            type="button"
            disabled={runCronMutation.isPending}
            onClick={() => runCronMutation.mutate()}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#0F2942] bg-white px-4 text-xs font-bold text-[#0F2942] hover:bg-slate-50"
          >
            <Play className="h-4 w-4" /> Jalankan Cek Pemeliharaan Sekarang
          </button>
        </div>
      </section>

      {/* Audit Logs */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs">
        <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
          <History className="h-5 w-5 text-[#0F2942]" /> Log Aktivitas Terbaru
        </h2>
        <div className="mt-4 max-h-80 overflow-y-auto divide-y divide-slate-100 text-sm">
          {(logs ?? []).map((log) => (
            <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <div>
                <span className="font-bold text-slate-900">{log.actorName}</span>{" "}
                <span className="text-slate-700">— {log.summary}</span>
                <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-500">
                  {log.action}
                </span>
              </div>
              <span className="text-xs text-slate-400">
                {formatWibDate(log.createdAt, "datetime")}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
