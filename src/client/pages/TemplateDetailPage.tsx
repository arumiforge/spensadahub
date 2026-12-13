import { useMutation, useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  Check,
  Copy,
  ExternalLink,
  Heart,
  History,
  Layers,
  Maximize2,
  Printer,
  Ruler,
  Tag,
} from "lucide-react";
import { useState } from "react";
import { formatWibDate } from "../../shared/lib/wib";
import {
  CanvaConfirmModal,
  LightboxModal,
  TemplateCard,
  type TemplateCardItem,
  triggerOpenCanva,
} from "../components/catalog/TemplateCard";
import { BackButton, Breadcrumb } from "../components/layout/AppShell";
import { TemplateStatusBadge } from "../components/ui/StatusBadge";
import { useToast } from "../components/ui/ToastProvider";
import { apiRequest, queryClient } from "../lib/api";
import { useRouter } from "../lib/router";

interface TemplateDetailPayload {
  template: TemplateCardItem & {
    mediaLabel: string;
    description: string;
    tags: string[];
    printSpecs: string;
    captionTemplate: string;
    currentVersion: number;
    createdAt: string;
    updatedAt: string;
  };
  gallery: Array<{
    id: string;
    assetId: string | null;
    url: string;
    thumbUrl: string;
    caption: string;
  }>;
  versions: Array<{
    id: string;
    versionNumber: number;
    versionLabel: string;
    canvaUrl: string;
    changelog: string;
    createdAt: string;
  }>;
  packs: Array<{
    packId: string;
    packCode: string;
    packTitle: string;
    packSlug: string;
  }>;
  related: TemplateCardItem[];
}

export function TemplateDetailPage({ idOrSlug }: { idOrSlug: string }) {
  const { navigate } = useRouter();
  const { toast } = useToast();
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [canvaModalOpen, setCanvaModalOpen] = useState(false);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [activeTab, setActiveTab] = useState<"specs" | "versions">("specs");

  const { data, isLoading, error } = useQuery({
    queryKey: ["template-detail", idOrSlug],
    queryFn: () =>
      apiRequest<TemplateDetailPayload>(`/api/templates/${encodeURIComponent(idOrSlug)}`),
  });

  const favMutation = useMutation({
    mutationFn: (id: string) =>
      apiRequest<{ isFavorited: boolean }>(`/api/templates/${id}/favorite`, { method: "POST" }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["template-detail", idOrSlug] });
      queryClient.invalidateQueries({ queryKey: ["templates-catalog"] });
      toast("info", res.isFavorited ? "Disimpan ke Favorit Saya" : "Dihapus dari Favorit");
    },
  });

  if (isLoading) {
    return <div className="h-96 animate-pulse rounded-3xl bg-slate-200/70" />;
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-white p-8 text-center">
        <p className="font-bold text-slate-900">Template tidak ditemukan.</p>
        <div className="mt-4">
          <BackButton to="/templates" label="Kembali ke Katalog" />
        </div>
      </div>
    );
  }

  const { template, gallery, versions, packs, related } = data;
  const activeSlide = gallery[activeSlideIdx] ?? gallery[0];

  const handleCopyCaption = async () => {
    if (!template.captionTemplate) return;
    await navigator.clipboard.writeText(template.captionTemplate);
    setCopiedCaption(true);
    toast("success", "Template caption resmi disalin.");
    window.setTimeout(() => setCopiedCaption(false), 2000);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Breadcrumb
          items={[
            { label: "Beranda", to: "/" },
            { label: "Katalog Template", to: "/templates" },
            { label: template.code },
          ]}
        />
        <BackButton to="/templates" label="Semua Template" />
      </div>

      <div className="grid gap-7 lg:grid-cols-12">
        {/* Left: Large Uncropped Multi-Slide Preview */}
        <div className="space-y-3 lg:col-span-7">
          <div className="relative flex min-h-[320px] items-center justify-center overflow-hidden rounded-3xl border border-slate-200 bg-slate-100 p-4 sm:min-h-[460px] sm:p-6">
            {activeSlide ? (
              <img
                src={activeSlide.url}
                alt={activeSlide.caption}
                className="max-h-[540px] w-auto max-w-full rounded-xl object-contain shadow-md"
              />
            ) : null}

            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              className="absolute right-4 bottom-4 inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-200 bg-white/95 px-3.5 text-xs font-bold text-slate-800 shadow-sm hover:bg-white"
            >
              <Maximize2 className="h-4 w-4" /> Perbesar (Lightbox)
            </button>
          </div>

          {/* Multi-Slide Thumbnails */}
          {gallery.length > 1 ? (
            <div className="flex gap-2.5 overflow-x-auto pb-1">
              {gallery.map((slide, idx) => (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => setActiveSlideIdx(idx)}
                  className={`flex h-20 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 bg-slate-100 p-1 transition ${
                    idx === activeSlideIdx
                      ? "border-[#0F2942] shadow-xs"
                      : "border-slate-200 opacity-75 hover:opacity-100"
                  }`}
                >
                  <img
                    src={slide.thumbUrl}
                    alt={slide.caption}
                    className="max-h-full max-w-full object-contain"
                  />
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {/* Right: Specifications + Edit in Canva */}
        <div className="space-y-5 lg:col-span-5">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-bold text-slate-700">
                  {template.code}
                </span>
                <TemplateStatusBadge status={template.status} />
                <span className="rounded-lg bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-800">
                  v{template.currentVersion}
                </span>
              </div>

              <button
                type="button"
                onClick={() => favMutation.mutate(template.id)}
                className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition ${
                  template.isFavorited
                    ? "border-rose-200 bg-rose-50 text-rose-700"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                <Heart className={`h-4 w-4 ${template.isFavorited ? "fill-current" : ""}`} />
                {template.isFavorited ? "Tersimpan" : "Simpan"}
              </button>
            </div>

            <h1 className="mt-3 text-2xl font-extrabold leading-snug text-slate-900">
              {template.title}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{template.description}</p>

            {/* Primary CTA: EDIT DI CANVA (Zero Download Policy for Templates) */}
            <div className="mt-5 space-y-2.5">
              <button
                type="button"
                onClick={() => triggerOpenCanva(template, () => setCanvaModalOpen(true))}
                className="flex min-h-[50px] w-full items-center justify-center gap-2.5 rounded-2xl bg-[#0F2942] px-6 py-3 text-base font-extrabold text-white shadow-sm transition hover:bg-[#163A5F]"
              >
                <ExternalLink className="h-5 w-5 text-amber-300" />
                EDIT DI CANVA
              </button>

              <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <span>
                  <strong>Template akan dibuka di Canva.</strong> Buat salinan template sebelum
                  melakukan pengeditan agar desain resmi tidak berubah.
                </span>
              </div>
            </div>

            {/* Tabs: Spesifikasi vs Riwayat Versi */}
            <div className="mt-6 flex gap-1 border-b border-slate-200">
              <button
                type="button"
                onClick={() => setActiveTab("specs")}
                className={`border-b-2 px-3 py-2 text-sm font-bold transition ${
                  activeTab === "specs"
                    ? "border-[#0F2942] text-[#0F2942]"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                Spesifikasi Desain
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("versions")}
                className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-bold transition ${
                  activeTab === "versions"
                    ? "border-[#0F2942] text-[#0F2942]"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <History className="h-3.5 w-3.5" /> Riwayat Versi ({versions.length})
              </button>
            </div>

            {activeTab === "specs" ? (
              <div className="mt-4 space-y-4">
                <dl className="grid grid-cols-2 gap-3 text-sm">
                  <div className="rounded-xl bg-slate-50 p-3">
                    <dt className="text-xs font-semibold text-slate-500">Kategori</dt>
                    <dd className="mt-0.5 font-bold text-slate-900">
                      {template.categoryName}
                      {template.subcategoryName ? ` → ${template.subcategoryName}` : ""}
                    </dd>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <dt className="text-xs font-semibold text-slate-500">Format &amp; Media</dt>
                    <dd className="mt-0.5 font-bold text-slate-900">
                      {template.formatName} ({template.mediaLabel})
                    </dd>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <dt className="text-xs font-semibold text-slate-500">Ukuran &amp; Rasio</dt>
                    <dd className="mt-0.5 inline-flex items-center gap-1 font-bold text-slate-900">
                      <Ruler className="h-3.5 w-3.5 text-slate-500" />
                      {template.width} × {template.height} {template.unit} ({template.ratio})
                    </dd>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <dt className="text-xs font-semibold text-slate-500">Orientasi &amp; Tema</dt>
                    <dd className="mt-0.5 flex items-center gap-1.5 font-bold text-slate-900 capitalize">
                      <span
                        className="h-3 w-3 rounded-full"
                        style={{ backgroundColor: template.themePrimaryHex }}
                      />
                      {template.orientation} • {template.themeName}
                    </dd>
                  </div>
                </dl>

                {template.printSpecs ? (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <p className="flex items-center gap-1.5 text-xs font-bold text-slate-800 uppercase">
                      <Printer className="h-3.5 w-3.5 text-[#0F2942]" /> Spesifikasi Cetak / Ekspor
                    </p>
                    <p className="mt-1 text-sm text-slate-700">{template.printSpecs}</p>
                  </div>
                ) : null}

                {template.captionTemplate ? (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-slate-800 uppercase">
                        Template Caption &amp; Hashtag Resmi
                      </p>
                      <button
                        type="button"
                        onClick={handleCopyCaption}
                        className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-bold text-[#0F2942] border border-slate-200 hover:bg-slate-100"
                      >
                        {copiedCaption ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600" /> Disalin
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" /> Salin Caption
                          </>
                        )}
                      </button>
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">
                      {template.captionTemplate}
                    </p>
                  </div>
                ) : null}

                {template.tags.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Tag className="h-3.5 w-3.5 text-slate-400" />
                    {template.tags.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => navigate(`/templates?tag=${encodeURIComponent(tag)}`)}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        #{tag}
                      </button>
                    ))}
                  </div>
                ) : null}

                {packs.length > 0 ? (
                  <div className="rounded-2xl border border-blue-200 bg-blue-50/60 p-3.5">
                    <p className="flex items-center gap-1.5 text-xs font-bold text-blue-900">
                      <Layers className="h-3.5 w-3.5" /> Termasuk dalam Template Pack:
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {packs.map((p) => (
                        <button
                          key={p.packId}
                          type="button"
                          onClick={() => navigate(`/packs/${p.packSlug}`)}
                          className="rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-[#0F2942] shadow-2xs hover:underline"
                        >
                          {p.packCode} — {p.packTitle}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="mt-4 space-y-2.5">
                {versions.map((v) => (
                  <div
                    key={v.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3"
                  >
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {v.versionLabel} (v{v.versionNumber})
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600">{v.changelog}</p>
                      <p className="mt-1 text-[11px] text-slate-400">
                        {formatWibDate(v.createdAt, "datetime")}
                      </p>
                    </div>
                    <a
                      href={v.canvaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0F2942] hover:bg-slate-100"
                    >
                      Buka Link
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Related Templates */}
      {related.length > 0 ? (
        <section className="space-y-4">
          <h2 className="text-xl font-extrabold text-slate-900">Template Terkait Lainnya</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((item) => (
              <TemplateCard
                key={item.id}
                item={item}
                onToggleFavorite={(id) => favMutation.mutate(id)}
              />
            ))}
          </div>
        </section>
      ) : null}

      {activeSlide ? (
        <LightboxModal
          open={lightboxOpen}
          onClose={() => setLightboxOpen(false)}
          imageUrl={activeSlide.url}
          title={`${template.code} — ${template.title}`}
          caption={activeSlide.caption}
        />
      ) : null}

      <CanvaConfirmModal
        open={canvaModalOpen}
        onClose={() => setCanvaModalOpen(false)}
        templateId={template.id}
        templateTitle={template.title}
        canvaUrl={template.canvaUrl}
      />
    </div>
  );
}
