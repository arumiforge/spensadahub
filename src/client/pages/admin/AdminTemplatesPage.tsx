import { useMutation, useQuery } from "@tanstack/react-query";
import {
  Archive,
  CopyPlus,
  Download,
  FileSpreadsheet,
  Layers,
  Pencil,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { useState } from "react";
import type { TemplateCardItem } from "../../components/catalog/TemplateCard";
import { Modal } from "../../components/ui/Modal";
import { TemplateStatusBadge } from "../../components/ui/StatusBadge";
import { useToast } from "../../components/ui/ToastProvider";
import { apiRequest, apiRequestWithMeta, queryClient } from "../../lib/api";
import { useAppSession } from "../../lib/auth-context";
import { downloadTextFile, parseCsvRecords } from "../../lib/csv";
import { uploadTemplatePreviewImage } from "../../lib/image-compressor";

interface AdminTemplateDetailResp {
  template: TemplateCardItem & {
    categoryId: string;
    subcategoryId: string | null;
    formatId: string;
    themeId: string;
    mediaLabel: string;
    coverAssetId: string | null;
    description: string;
    tags: string[];
    printSpecs: string;
    captionTemplate: string;
  };
  gallery: Array<{
    id: string;
    assetId: string | null;
    url: string;
    thumbUrl: string;
    caption: string;
  }>;
}

interface PackRow {
  id: string;
  code: string;
  title: string;
  description: string;
  categoryId: string;
  themeId: string;
  itemCount: number;
  items: Array<{
    templateId: string;
    itemLabel: string;
    templateCode: string;
    templateTitle: string;
  }>;
}

const SAMPLE_TEMPLATE_CSV = `title,category,subcategory,format,theme,canvaUrl,tags,printSpecs,captionTemplate,status
Banner PPDB / SPMB 2027,Kegiatan Sekolah,Kegiatan Tahunan,Banner,Dawe Blue,https://www.canva.com/design/DAGsampleSPMB/view?mode=preview,"SPMB;Banner;2027",Flexi 340 gsm ukuran 300x100 cm,Informasi Penerimaan Murid Baru SMP Negeri 1 Dawe.,official`;

export function AdminTemplatesPage() {
  const { taxonomies } = useAppSession();
  const { toast } = useToast();

  const [tab, setTab] = useState<"templates" | "packs">("templates");
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [csvText, setCsvText] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);

  // Template form state
  const [title, setTitle] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [subcategoryId, setSubcategoryId] = useState("");
  const [formatId, setFormatId] = useState("");
  const [themeId, setThemeId] = useState("");
  const [width, setWidth] = useState("300");
  const [height, setHeight] = useState("100");
  const [unit, setUnit] = useState<"cm" | "px" | "mm">("cm");
  const [orientation, setOrientation] = useState<"landscape" | "portrait" | "square">("landscape");
  const [ratio, setRatio] = useState("3:1");
  const [mediaLabel, setMediaLabel] = useState("Banner / Spanduk");
  const [canvaUrl, setCanvaUrl] = useState("");
  const [coverAssetId, setCoverAssetId] = useState<string | null>(null);
  const [coverPreviewUrl, setCoverPreviewUrl] = useState<string | null>(null);
  const [slides, setSlides] = useState<
    Array<{ assetId: string; thumbUrl: string; caption: string }>
  >([]);
  const [description, setDescription] = useState("");
  const [tagsInput, setTagsInput] = useState("");
  const [printSpecs, setPrintSpecs] = useState("");
  const [captionTemplate, setCaptionTemplate] = useState("");
  const [status, setStatus] = useState<"official" | "recommended" | "seasonal" | "archived">(
    "official",
  );
  const [isFeatured, setIsFeatured] = useState(false);
  const [isRecommended, setIsRecommended] = useState(false);
  const [createNewVersion, setCreateNewVersion] = useState(false);
  const [versionLabel, setVersionLabel] = useState("");
  const [versionChangelog, setVersionChangelog] = useState("");

  // Pack form state
  const [packModalOpen, setPackModalOpen] = useState(false);
  const [packTitle, setPackTitle] = useState("");
  const [packDesc, setPackDesc] = useState("");
  const [packCatId, setPackCatId] = useState("");
  const [packThemeId, setPackThemeId] = useState("");
  const [packItems, setPackItems] = useState<Array<{ templateId: string; itemLabel: string }>>([]);

  const { data: tplRes, isLoading } = useQuery({
    queryKey: ["admin-templates-all"],
    queryFn: () =>
      apiRequestWithMeta<TemplateCardItem[]>("/api/templates?includeArchived=1&pageSize=60"),
  });

  const { data: packs } = useQuery({
    queryKey: ["template-packs"],
    queryFn: () => apiRequest<PackRow[]>("/api/packs"),
  });

  const parentCats = (taxonomies?.categories ?? []).filter((c) => !c.parentId);
  const childCats = (taxonomies?.categories ?? []).filter((c) => c.parentId === categoryId);

  const resetForm = () => {
    setEditingId(null);
    setTitle("");
    const firstCat = parentCats[0]?.id ?? "";
    const firstFmt = taxonomies?.formats[0];
    const firstTheme = taxonomies?.themes[0]?.id ?? "";
    setCategoryId(firstCat);
    setSubcategoryId("");
    setFormatId(firstFmt?.id ?? "");
    setThemeId(firstTheme);
    setWidth(String(firstFmt?.defaultWidth ?? 300));
    setHeight(String(firstFmt?.defaultHeight ?? 100));
    setUnit(firstFmt?.defaultUnit ?? "cm");
    setOrientation(firstFmt?.defaultOrientation ?? "landscape");
    setRatio(firstFmt?.defaultRatio ?? "3:1");
    setMediaLabel(firstFmt?.mediaType ?? "Banner");
    setCanvaUrl("");
    setCoverAssetId(null);
    setCoverPreviewUrl(null);
    setSlides([]);
    setDescription("");
    setTagsInput("");
    setPrintSpecs(firstFmt?.printGuideline ?? "");
    setCaptionTemplate("");
    setStatus("official");
    setIsFeatured(false);
    setIsRecommended(false);
    setCreateNewVersion(false);
    setVersionLabel("");
    setVersionChangelog("");
  };

  const handleFormatChange = (newFormatId: string) => {
    setFormatId(newFormatId);
    const fmt = taxonomies?.formats.find((f) => f.id === newFormatId);
    if (!fmt) return;
    setWidth(String(fmt.defaultWidth));
    setHeight(String(fmt.defaultHeight));
    setUnit(fmt.defaultUnit);
    setOrientation(fmt.defaultOrientation);
    setRatio(fmt.defaultRatio);
    setMediaLabel(fmt.mediaType);
    if (!printSpecs.trim()) setPrintSpecs(fmt.printGuideline);
  };

  const openEdit = async (tplId: string) => {
    try {
      const detail = await apiRequest<AdminTemplateDetailResp>(`/api/templates/${tplId}`);
      const t = detail.template;
      setEditingId(t.id);
      setTitle(t.title);
      setCategoryId(t.categoryId);
      setSubcategoryId(t.subcategoryId ?? "");
      setFormatId(t.formatId);
      setThemeId(t.themeId);
      setWidth(String(t.width));
      setHeight(String(t.height));
      setUnit(t.unit as "cm" | "px" | "mm");
      setOrientation(t.orientation as "landscape" | "portrait" | "square");
      setRatio(t.ratio);
      setMediaLabel(t.mediaLabel);
      setCanvaUrl(t.canvaUrl);
      setCoverAssetId(t.coverAssetId);
      setCoverPreviewUrl(t.thumbUrl);
      setSlides(
        detail.gallery
          .filter((g) => g.id !== "cover" && g.assetId)
          .map((g) => ({ assetId: g.assetId!, thumbUrl: g.thumbUrl, caption: g.caption })),
      );
      setDescription(t.description);
      setTagsInput(t.tags.join(", "));
      setPrintSpecs(t.printSpecs);
      setCaptionTemplate(t.captionTemplate);
      setStatus(t.status as "official" | "recommended" | "seasonal" | "archived");
      setIsFeatured(t.isFeatured);
      setIsRecommended(t.isRecommended);
      setCreateNewVersion(false);
      setFormOpen(true);
    } catch (err) {
      toast("error", "Gagal memuat detail template", (err as Error).message);
    }
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = {
        title,
        categoryId,
        subcategoryId: subcategoryId || null,
        formatId,
        themeId,
        width: Number(width),
        height: Number(height),
        unit,
        orientation,
        ratio,
        mediaLabel,
        canvaUrl,
        coverAssetId,
        slides: slides.map((s) => ({ assetId: s.assetId, caption: s.caption })),
        description,
        tags: tagsInput
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        printSpecs,
        captionTemplate,
        status,
        isFeatured,
        isRecommended,
        createNewVersion,
        versionLabel: versionLabel || undefined,
        versionChangelog: versionChangelog || undefined,
      };
      return editingId
        ? apiRequest(`/api/templates/${editingId}`, {
            method: "PATCH",
            body: JSON.stringify(payload),
          })
        : apiRequest("/api/templates", {
            method: "POST",
            body: JSON.stringify(payload),
          });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-templates-all"] });
      queryClient.invalidateQueries({ queryKey: ["templates-catalog"] });
      queryClient.invalidateQueries({ queryKey: ["home-overview"] });
      setFormOpen(false);
      toast("success", editingId ? "Template diperbarui." : "Template baru berhasil ditambahkan.");
    },
    onError: (err: Error) => toast("error", "Gagal menyimpan template", err.message),
  });

  const duplicateMutation = useMutation({
    mutationFn: (id: string) => apiRequest(`/api/templates/${id}/duplicate`, { method: "POST" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-templates-all"] });
      toast("success", "Template berhasil diduplikasi.");
    },
  });

  const archiveMutation = useMutation({
    mutationFn: (id: string) => apiRequest(`/api/templates/${id}/archive`, { method: "POST" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-templates-all"] });
      queryClient.invalidateQueries({ queryKey: ["templates-catalog"] });
      toast("info", "Status arsip template diperbarui.");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest(`/api/templates/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-templates-all"] });
      queryClient.invalidateQueries({ queryKey: ["templates-catalog"] });
      toast("success", "Template dan file preview di R2 telah dihapus.");
    },
    onError: (err: Error) => toast("error", "Gagal menghapus template", err.message),
  });

  const csvImportMutation = useMutation({
    mutationFn: () => {
      const parsed = parseCsvRecords(csvText);
      return apiRequest<{ importedCount: number }>("/api/templates/import-csv", {
        method: "POST",
        body: JSON.stringify({ rows: parsed }),
      });
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["admin-templates-all"] });
      queryClient.invalidateQueries({ queryKey: ["templates-catalog"] });
      setCsvModalOpen(false);
      setCsvText("");
      toast("success", `${res.importedCount} template berhasil diimpor dari CSV!`);
    },
    onError: (err: Error) => toast("error", "Gagal mengimpor CSV template", err.message),
  });

  const createPackMutation = useMutation({
    mutationFn: () =>
      apiRequest("/api/packs", {
        method: "POST",
        body: JSON.stringify({
          title: packTitle,
          description: packDesc,
          categoryId: packCatId || parentCats[0]?.id,
          themeId: packThemeId || taxonomies?.themes[0]?.id,
          isFeatured: true,
          items: packItems,
        }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["template-packs"] });
      setPackModalOpen(false);
      setPackTitle("");
      setPackDesc("");
      setPackItems([]);
      toast("success", "Template Pack berhasil dibuat.");
    },
    onError: (err: Error) => toast("error", "Gagal membuat Pack", err.message),
  });

  const handleCoverUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploadingImage(true);
    try {
      const res = await uploadTemplatePreviewImage(file);
      setCoverAssetId(res.assetId);
      setCoverPreviewUrl(res.thumbUrl);
      toast("success", "Preview dikonversi ke WebP & diunggah ke R2.");
    } catch (err) {
      toast("error", "Gagal mengunggah preview", (err as Error).message);
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSlideUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploadingImage(true);
    try {
      const res = await uploadTemplatePreviewImage(file);
      setSlides((prev) => [
        ...prev,
        { assetId: res.assetId, thumbUrl: res.thumbUrl, caption: `Slide ${prev.length + 2}` },
      ]);
      toast("success", "Slide tambahan diunggah ke R2.");
    } catch (err) {
      toast("error", "Gagal mengunggah slide", (err as Error).message);
    } finally {
      setUploadingImage(false);
    }
  };

  const items = tplRes?.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Kelola Template &amp; Pack</h1>
          <p className="mt-1 text-sm text-slate-600">
            Tambah link Canva, upload preview WebP ke Cloudflare R2, kelola versi tahunan, atau
            import massal via CSV.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setCsvModalOpen(true)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <FileSpreadsheet className="h-4 w-4" /> Import CSV Template
          </button>
          <button
            type="button"
            onClick={() => {
              setPackCatId(parentCats[0]?.id ?? "");
              setPackThemeId(taxonomies?.themes[0]?.id ?? "");
              setPackItems(
                items[0] ? [{ templateId: items[0].id, itemLabel: items[0].formatName }] : [],
              );
              setPackModalOpen(true);
            }}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#0F2942] bg-white px-3.5 text-xs font-bold text-[#0F2942] hover:bg-slate-50"
          >
            <Layers className="h-4 w-4" /> + Template Pack
          </button>
          <button
            type="button"
            onClick={() => {
              resetForm();
              setFormOpen(true);
            }}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#0F2942] px-4 text-xs font-bold text-white hover:bg-[#163A5F]"
          >
            <Plus className="h-4 w-4" /> + Tambah Template
          </button>
        </div>
      </div>

      <div className="flex gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setTab("templates")}
          className={`border-b-2 px-4 py-2.5 text-sm font-bold ${
            tab === "templates"
              ? "border-[#0F2942] text-[#0F2942]"
              : "border-transparent text-slate-500"
          }`}
        >
          Daftar Template ({items.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("packs")}
          className={`border-b-2 px-4 py-2.5 text-sm font-bold ${
            tab === "packs"
              ? "border-[#0F2942] text-[#0F2942]"
              : "border-transparent text-slate-500"
          }`}
        >
          Template Packs ({packs?.length ?? 0})
        </button>
      </div>

      {tab === "templates" ? (
        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xs">
          {isLoading ? (
            <div className="p-8 text-center text-sm text-slate-500">Memuat template...</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600 uppercase">
                  <tr>
                    <th className="px-4 py-3">Preview &amp; Kode</th>
                    <th className="px-4 py-3">Nama Template</th>
                    <th className="px-4 py-3">Kategori &amp; Format</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Penggunaan</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <img
                            src={t.thumbUrl}
                            alt={t.title}
                            className="h-12 w-16 rounded-lg bg-slate-100 object-contain p-1"
                          />
                          <span className="font-mono text-xs font-bold text-slate-700">
                            {t.code}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-bold text-slate-900">{t.title}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {t.categoryName} • {t.formatName} ({t.width}×{t.height} {t.unit})
                      </td>
                      <td className="px-4 py-3">
                        <TemplateStatusBadge status={t.status} />
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold text-slate-600">
                        {t.useCount}× dibuka
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(t.id)}
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                            title="Edit"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => duplicateMutation.mutate(t.id)}
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                            title="Duplikasi"
                          >
                            <CopyPlus className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => archiveMutation.mutate(t.id)}
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-amber-700 hover:bg-amber-50"
                            title="Arsipkan / Aktifkan"
                          >
                            <Archive className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (
                                window.confirm(
                                  `Hapus permanen ${t.code} (${t.title}) beserta gambarnya di R2?`,
                                )
                              ) {
                                deleteMutation.mutate(t.id);
                              }
                            }}
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                            title="Hapus Permanen"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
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
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {(packs ?? []).map((p) => (
            <div key={p.id} className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-slate-600">{p.code}</span>
                <span className="text-xs font-bold text-[#1D4ED8]">{p.itemCount} item</span>
              </div>
              <h3 className="mt-1.5 text-base font-extrabold text-slate-900">{p.title}</h3>
              <p className="mt-1 text-xs text-slate-600">{p.description}</p>
              <ul className="mt-3 space-y-1 text-xs text-slate-700">
                {p.items.map((i) => (
                  <li key={`${i.templateId}-${i.itemLabel}`}>
                    • <strong>{i.itemLabel}</strong> ({i.templateCode})
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Template Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? "Edit Template Desain" : "Tambah Template Canva Baru"}
        subtitle="Pilih Format untuk mengisi ukuran, unit, orientasi, dan rasio secara otomatis."
        maxWidthClass="max-w-3xl"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700">Nama Template</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Banner MPLS SMP 1 Dawe 2026"
                className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700">Kategori</label>
              <select
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  setSubcategoryId("");
                }}
                className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm"
              >
                {parentCats.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.codeNum}. {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700">Subkategori</label>
              <select
                value={subcategoryId}
                onChange={(e) => setSubcategoryId(e.target.value)}
                className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm"
              >
                <option value="">-- Opsional --</option>
                {childCats.map((sc) => (
                  <option key={sc.id} value={sc.id}>
                    {sc.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700">
                Format Desain (Auto-Fill Ukuran)
              </label>
              <select
                value={formatId}
                onChange={(e) => handleFormatChange(e.target.value)}
                className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm font-semibold"
              >
                {(taxonomies?.formats ?? []).map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} ({f.defaultWidth}×{f.defaultHeight} {f.defaultUnit})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700">Tema Warna</label>
              <select
                value={themeId}
                onChange={(e) => setThemeId(e.target.value)}
                className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm"
              >
                {(taxonomies?.themes ?? []).map((th) => (
                  <option key={th.id} value={th.id}>
                    {th.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            <div>
              <label className="block text-[11px] font-bold text-slate-600">Lebar</label>
              <input
                type="number"
                step="0.1"
                required
                value={width}
                onChange={(e) => setWidth(e.target.value)}
                className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 px-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600">Tinggi</label>
              <input
                type="number"
                step="0.1"
                required
                value={height}
                onChange={(e) => setHeight(e.target.value)}
                className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 px-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600">Unit</label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value as "cm" | "px" | "mm")}
                className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 px-2 text-sm"
              >
                <option value="cm">cm</option>
                <option value="px">px</option>
                <option value="mm">mm</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600">Orientasi</label>
              <select
                value={orientation}
                onChange={(e) =>
                  setOrientation(e.target.value as "landscape" | "portrait" | "square")
                }
                className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 px-2 text-sm"
              >
                <option value="landscape">Landscape</option>
                <option value="portrait">Portrait</option>
                <option value="square">Square</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600">Rasio</label>
              <input
                type="text"
                required
                value={ratio}
                onChange={(e) => setRatio(e.target.value)}
                className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 px-2.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700">
              Canva Template URL (https://www.canva.com/...)
            </label>
            <input
              type="url"
              required
              placeholder="https://www.canva.com/design/.../view?mode=preview"
              value={canvaUrl}
              onChange={(e) => setCanvaUrl(e.target.value)}
              className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm"
            />
          </div>

          {/* R2 WebP Cover & Multi-Slide Uploader */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-slate-800">
                  Preview Desain (Auto-Kompres WebP ke R2, maks 15 MB)
                </p>
                <p className="text-[11px] text-slate-500">
                  Jika kosong saat disimpan, otomatis memakai preview SVG resmi sekolah.
                </p>
              </div>
              <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl bg-[#0F2942] px-3.5 text-xs font-bold text-white hover:bg-[#163A5F]">
                <Upload className="h-3.5 w-3.5" />
                {uploadingImage ? "Mengompres & Mengunggah..." : "Upload Cover WebP/PNG/JPG"}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => handleCoverUpload(e.target.files?.[0])}
                />
              </label>
            </div>

            {coverPreviewUrl ? (
              <div className="flex items-center gap-3">
                <img
                  src={coverPreviewUrl}
                  alt="Cover preview"
                  className="h-20 w-28 rounded-lg border border-slate-200 bg-white object-contain p-1"
                />
                {coverAssetId ? (
                  <button
                    type="button"
                    onClick={() => {
                      setCoverAssetId(null);
                      setCoverPreviewUrl(null);
                    }}
                    className="text-xs font-semibold text-rose-600 hover:underline"
                  >
                    Hapus Gambar Kustom
                  </button>
                ) : null}
              </div>
            ) : null}

            <div className="border-t border-slate-200 pt-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700">
                  Slide Tambahan Opsional ({slides.length})
                </span>
                <label className="cursor-pointer text-xs font-bold text-[#1D4ED8] hover:underline">
                  + Tambah Slide
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => handleSlideUpload(e.target.files?.[0])}
                  />
                </label>
              </div>
              {slides.length > 0 ? (
                <div className="mt-2 flex flex-wrap gap-2">
                  {slides.map((s, idx) => (
                    <div
                      key={s.assetId}
                      className="relative rounded-lg border border-slate-200 bg-white p-1"
                    >
                      <img src={s.thumbUrl} alt={s.caption} className="h-14 w-16 object-contain" />
                      <button
                        type="button"
                        onClick={() => setSlides((prev) => prev.filter((_, i) => i !== idx))}
                        className="mt-1 block w-full text-center text-[10px] font-bold text-rose-600"
                      >
                        Hapus
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700">Deskripsi Singkat</label>
            <textarea
              rows={2}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 p-3 text-sm"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-slate-700">
                Tags (pisahkan dengan koma)
              </label>
              <input
                type="text"
                placeholder="MPLS, siswa, banner, 2026"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700">Status Template</label>
              <select
                value={status}
                onChange={(e) =>
                  setStatus(e.target.value as "official" | "recommended" | "seasonal" | "archived")
                }
                className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 px-3 text-sm"
              >
                <option value="official">Official</option>
                <option value="recommended">Recommended</option>
                <option value="seasonal">Seasonal</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-slate-700">
                Spesifikasi Cetak / Ekspor (Opsional)
              </label>
              <textarea
                rows={2}
                value={printSpecs}
                onChange={(e) => setPrintSpecs(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700">
                Template Caption Medsos (Opsional)
              </label>
              <textarea
                rows={2}
                value={captionTemplate}
                onChange={(e) => setCaptionTemplate(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-4 text-sm">
            <label className="flex items-center gap-2 font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
                className="h-4 w-4 rounded"
              />
              Featured di Beranda
            </label>
            <label className="flex items-center gap-2 font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={isRecommended}
                onChange={(e) => setIsRecommended(e.target.checked)}
                className="h-4 w-4 rounded"
              />
              Badge Recommended
            </label>
            {editingId ? (
              <label className="flex items-center gap-2 font-semibold text-[#1D4ED8]">
                <input
                  type="checkbox"
                  checked={createNewVersion}
                  onChange={(e) => setCreateNewVersion(e.target.checked)}
                  className="h-4 w-4 rounded"
                />
                Catat sebagai Versi Baru (arsipkan link lama)
              </label>
            ) : null}
          </div>

          {createNewVersion ? (
            <div className="grid gap-3 rounded-xl border border-blue-200 bg-blue-50/50 p-3 sm:grid-cols-2">
              <input
                type="text"
                placeholder="Label versi (mis. v2.0 — TA 2027/2028)"
                value={versionLabel}
                onChange={(e) => setVersionLabel(e.target.value)}
                className="min-h-[38px] rounded-lg border border-slate-200 bg-white px-3 text-sm"
              />
              <input
                type="text"
                placeholder="Catatan perubahan"
                value={versionChangelog}
                onChange={(e) => setVersionChangelog(e.target.value)}
                className="min-h-[38px] rounded-lg border border-slate-200 bg-white px-3 text-sm"
              />
            </div>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="min-h-[42px] rounded-xl border border-slate-200 px-4 text-sm font-semibold"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saveMutation.isPending || uploadingImage}
              className="min-h-[42px] rounded-xl bg-[#0F2942] px-6 text-sm font-bold text-white disabled:opacity-50"
            >
              {saveMutation.isPending ? "Menyimpan..." : "Simpan Template"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Bulk CSV Import Modal */}
      <Modal
        open={csvModalOpen}
        onClose={() => setCsvModalOpen(false)}
        title="Bulk Import Template Canva via CSV"
        subtitle="Masukkan puluhan link Canva lama sekaligus menggunakan format CSV."
      >
        <div className="space-y-4">
          <button
            type="button"
            onClick={() =>
              downloadTextFile("contoh-import-template-spensada.csv", SAMPLE_TEMPLATE_CSV)
            }
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1D4ED8] hover:underline"
          >
            <Download className="h-3.5 w-3.5" /> Unduh Contoh Format CSV Template
          </button>
          <textarea
            rows={8}
            placeholder={SAMPLE_TEMPLATE_CSV}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            className="w-full rounded-xl border border-slate-200 p-3 font-mono text-xs"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCsvModalOpen(false)}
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
              {csvImportMutation.isPending ? "Mengimpor..." : "Import Sekarang"}
            </button>
          </div>
        </div>
      </Modal>

      {/* Create Template Pack Modal */}
      <Modal
        open={packModalOpen}
        onClose={() => setPackModalOpen(false)}
        title="Buat Template Pack Baru"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createPackMutation.mutate();
          }}
          className="space-y-3.5"
        >
          <input
            type="text"
            required
            placeholder="Nama Pack (mis. Paket Kelulusan 2027)"
            value={packTitle}
            onChange={(e) => setPackTitle(e.target.value)}
            className="min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm"
          />
          <textarea
            rows={2}
            placeholder="Deskripsi singkat paket desain..."
            value={packDesc}
            onChange={(e) => setPackDesc(e.target.value)}
            className="w-full rounded-xl border border-slate-200 p-3 text-sm"
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <select
              value={packCatId}
              onChange={(e) => setPackCatId(e.target.value)}
              className="min-h-[40px] rounded-xl border border-slate-200 px-3 text-sm"
            >
              {parentCats.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={packThemeId}
              onChange={(e) => setPackThemeId(e.target.value)}
              className="min-h-[40px] rounded-xl border border-slate-200 px-3 text-sm"
            >
              {(taxonomies?.themes ?? []).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700">
                Isi Template ({packItems.length})
              </span>
              <button
                type="button"
                onClick={() => {
                  if (items[0]) {
                    setPackItems((prev) => [
                      ...prev,
                      { templateId: items[0]!.id, itemLabel: items[0]!.formatName },
                    ]);
                  }
                }}
                className="text-xs font-bold text-[#1D4ED8]"
              >
                + Tambah Item
              </button>
            </div>
            {packItems.map((pi, idx) => (
              <div key={idx} className="grid grid-cols-2 gap-2">
                <select
                  value={pi.templateId}
                  onChange={(e) =>
                    setPackItems((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, templateId: e.target.value } : x)),
                    )
                  }
                  className="min-h-[38px] rounded-lg border border-slate-200 bg-white px-2 text-xs"
                >
                  {items.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.code} — {t.title}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={pi.itemLabel}
                  onChange={(e) =>
                    setPackItems((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, itemLabel: e.target.value } : x)),
                    )
                  }
                  placeholder="Label kebutuhan (mis. Banner Utama)"
                  className="min-h-[38px] rounded-lg border border-slate-200 bg-white px-2 text-xs"
                />
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPackModalOpen(false)}
              className="min-h-[40px] rounded-xl border border-slate-200 px-4 text-sm font-semibold"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={createPackMutation.isPending || packItems.length === 0}
              className="min-h-[40px] rounded-xl bg-[#0F2942] px-5 text-sm font-bold text-white"
            >
              Simpan Pack
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
