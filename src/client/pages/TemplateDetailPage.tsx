import { useMutation, useQuery } from "@tanstack/react-query";
import {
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
import { Callout, SectionHeader } from "../components/ui/ConsolePrimitives";
import { TemplateStatusBadge } from "../components/ui/StatusBadge";
import { useToast } from "../components/ui/ToastProvider";
import { apiRequest, queryClient } from "../lib/api";
import { useAppSession } from "../lib/auth-context";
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
  const { brand } = useAppSession();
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
    return <div className="h-96 animate-pulse rounded-lg border border-[#E0E0E0] bg-[#F2F2F2]" />;
  }

  if (error || !data) {
    return (
      <div className="ds-panel p-8 text-center">
        <p className="font-semibold text-[#0A0A0A]">Template tidak ditemukan.</p>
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
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E5E5] pb-3.5">
        <Breadcrumb
          items={[
            { label: "Ringkasan", to: "/" },
            { label: "Katalog Template", to: "/templates" },
            { label: template.code },
          ]}
        />
        <BackButton to="/templates" label="Semua Template" />
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Large Uncropped Multi-Slide Preview */}
        <div className="space-y-3 lg:col-span-7">
          <div className="ds-panel relative flex min-h-[320px] items-center justify-center overflow-hidden bg-[#F5F5F5] p-4 sm:min-h-[440px] sm:p-6">
            {activeSlide ? (
              <img
                src={activeSlide.url}
                alt={activeSlide.caption}
                className="max-h-[540px] w-auto max-w-full rounded border border-[#D4D4D4] object-contain shadow-sm"
              />
            ) : null}

            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              className="ds-btn-secondary absolute right-3.5 bottom-3.5 min-h-[34px] px-3 text-[12px]"
            >
              <Maximize2 className="h-3.5 w-3.5" /> Perbesar (Lightbox)
            </button>
          </div>

          {/* Multi-Slide Thumbnails */}
          {gallery.length > 1 ? (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {gallery.map((slide, idx) => (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => setActiveSlideIdx(idx)}
                  className={`flex h-20 w-24 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-[#F5F5F5] p-1 transition ${
                    idx === activeSlideIdx
                      ? "border-[#0A0A0A] ring-1 ring-[#0A0A0A]"
                      : "border-[#D4D4D4] opacity-75 hover:opacity-100"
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
          <div className="ds-panel p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="ds-code">{template.code}</span>
                <TemplateStatusBadge status={template.status} />
                <span className="ds-code">v{template.currentVersion}</span>
              </div>

              <button
                type="button"
                onClick={() => favMutation.mutate(template.id)}
                className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-[12px] font-semibold transition-colors ${
                  template.isFavorited
                    ? "border-[#0A0A0A] bg-[#0A0A0A] text-white"
                    : "border-[#D4D4D4] bg-white text-[#262626] hover:border-[#0A0A0A]"
                }`}
              >
                <Heart className={`h-3.5 w-3.5 ${template.isFavorited ? "fill-current" : ""}`} />
                {template.isFavorited ? "Tersimpan" : "Simpan"}
              </button>
            </div>

            <h1 className="mt-3 text-[20px] leading-snug font-semibold tracking-tight text-[#0A0A0A]">
              {template.title}
            </h1>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#525252]">
              {template.description}
            </p>

            {/* Primary CTA: EDIT DI CANVA */}
            <div className="mt-5 space-y-2.5">
              <button
                type="button"
                onClick={() => triggerOpenCanva(template, () => setCanvaModalOpen(true))}
                className="ds-btn-primary min-h-[42px] w-full text-[13.5px]"
              >
                <ExternalLink className="h-4 w-4" />
                EDIT DI CANVA
              </button>

              <Callout>
                <strong className="text-[#0A0A0A]">Template akan dibuka di Canva.</strong> Buat
                salinan template terlebih dahulu agar desain master resmi sekolah tidak berubah.
              </Callout>
            </div>

            {/* Tabs */}
            <div className="ds-tabs mt-5">
              <button
                type="button"
                onClick={() => setActiveTab("specs")}
                className={activeTab === "specs" ? "ds-tab ds-tab-active" : "ds-tab"}
              >
                Spesifikasi Desain
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("versions")}
                className={`inline-flex items-center gap-1.5 ${
                  activeTab === "versions" ? "ds-tab ds-tab-active" : "ds-tab"
                }`}
              >
                <History className="h-3.5 w-3.5" /> Riwayat Versi ({versions.length})
              </button>
            </div>

            {activeTab === "specs" ? (
              <div className="mt-4 space-y-4">
                <dl className="grid grid-cols-2 gap-2.5 text-[13px]">
                  <div className="rounded border border-[#E5E5E5] bg-[#FAFAFA] p-3">
                    <dt className="font-mono text-[10.5px] font-medium text-[#737373] uppercase">
                      Kategori
                    </dt>
                    <dd className="mt-1 font-semibold text-[#0A0A0A]">
                      {template.categoryName}
                      {template.subcategoryName ? ` / ${template.subcategoryName}` : ""}
                    </dd>
                  </div>
                  <div className="rounded border border-[#E5E5E5] bg-[#FAFAFA] p-3">
                    <dt className="font-mono text-[10.5px] font-medium text-[#737373] uppercase">
                      Format &amp; Media
                    </dt>
                    <dd className="mt-1 font-semibold text-[#0A0A0A]">
                      {template.formatName} ({template.mediaLabel})
                    </dd>
                  </div>
                  <div className="rounded border border-[#E5E5E5] bg-[#FAFAFA] p-3">
                    <dt className="font-mono text-[10.5px] font-medium text-[#737373] uppercase">
                      Ukuran &amp; Rasio
                    </dt>
                    <dd className="mt-1 inline-flex items-center gap-1 font-mono text-[12.5px] font-semibold text-[#0A0A0A]">
                      <Ruler className="h-3.5 w-3.5 text-[#737373]" />
                      {template.width}×{template.height} {template.unit} ({template.ratio})
                    </dd>
                  </div>
                  <div className="rounded border border-[#E5E5E5] bg-[#FAFAFA] p-3">
                    <dt className="font-mono text-[10.5px] font-medium text-[#737373] uppercase">
                      Orientasi &amp; Tema
                    </dt>
                    <dd className="mt-1 font-semibold text-[#0A0A0A] capitalize">
                      {template.orientation} • {template.themeName}
                    </dd>
                  </div>
                </dl>

                {template.printSpecs ? (
                  <div className="rounded-md border border-[#E0E0E0] bg-[#FAFAFA] p-3.5">
                    <p className="flex items-center gap-1.5 font-mono text-[11px] font-semibold text-[#0A0A0A] uppercase">
                      <Printer className="h-3.5 w-3.5" /> Spesifikasi Cetak / Ekspor
                    </p>
                    <p className="mt-1 text-[13px] text-[#404040]">{template.printSpecs}</p>
                  </div>
                ) : null}

                {template.captionTemplate ? (
                  <div className="rounded-md border border-[#E0E0E0] bg-[#FAFAFA] p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-mono text-[11px] font-semibold text-[#0A0A0A] uppercase">
                        Template Caption &amp; Hashtag Resmi
                      </p>
                      <div className="flex items-center gap-1.5">
                        <a
                          href={brand?.instagramUrl || "https://www.instagram.com/smp1dawe/"}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ds-btn-secondary min-h-[28px] px-2.5 font-mono text-[11px]"
                        >
                          {brand?.instagramHandle || "@smp1dawe"} ↗
                        </a>
                        <button
                          type="button"
                          onClick={handleCopyCaption}
                          className="ds-btn-secondary min-h-[28px] px-2.5 text-[11.5px]"
                        >
                          {copiedCaption ? (
                            <>
                              <Check className="h-3 w-3" /> Disalin
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" /> Salin Caption
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                    <p className="mt-2 text-[13px] whitespace-pre-wrap text-[#404040]">
                      {template.captionTemplate}
                    </p>
                  </div>
                ) : null}

                {template.tags.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Tag className="h-3.5 w-3.5 text-[#737373]" />
                    {template.tags.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => navigate(`/templates?tag=${encodeURIComponent(tag)}`)}
                        className="rounded border border-[#E0E0E0] bg-[#FAFAFA] px-2 py-0.5 font-mono text-[11.5px] font-medium text-[#404040] hover:border-[#0A0A0A] hover:text-[#0A0A0A]"
                      >
                        #{tag}
                      </button>
                    ))}
                  </div>
                ) : null}

                {packs.length > 0 ? (
                  <div className="rounded-md border border-[#E0E0E0] bg-[#FAFAFA] p-3.5">
                    <p className="flex items-center gap-1.5 font-mono text-[11px] font-semibold text-[#0A0A0A] uppercase">
                      <Layers className="h-3.5 w-3.5" /> Termasuk dalam Template Pack:
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {packs.map((p) => (
                        <button
                          key={p.packId}
                          type="button"
                          onClick={() => navigate(`/packs/${p.packSlug}`)}
                          className="ds-btn-secondary min-h-[30px] px-2.5 text-[12px]"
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
                    className="flex items-start justify-between gap-3 rounded-md border border-[#E0E0E0] bg-[#FAFAFA] p-3"
                  >
                    <div>
                      <p className="text-[13.5px] font-semibold text-[#0A0A0A]">
                        {v.versionLabel} <span className="ds-code ml-1">v{v.versionNumber}</span>
                      </p>
                      <p className="mt-0.5 text-[12.5px] text-[#525252]">{v.changelog}</p>
                      <p className="mt-1 font-mono text-[11px] text-[#737373]">
                        {formatWibDate(v.createdAt, "datetime")}
                      </p>
                    </div>
                    <a
                      href={v.canvaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ds-btn-secondary min-h-[30px] shrink-0 px-2.5 text-[12px]"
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
        <section className="space-y-3">
          <SectionHeader title="Template Terkait Lainnya" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
