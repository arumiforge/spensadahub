import { ExternalLink, Heart, Maximize2, Ruler } from "lucide-react";
import { useState } from "react";
import { apiRequest } from "../../lib/api";
import { useRouter } from "../../lib/router";
import { Callout } from "../ui/ConsolePrimitives";
import { Modal } from "../ui/Modal";
import { TemplateStatusBadge } from "../ui/StatusBadge";

export interface TemplateCardItem {
  id: string;
  code: string;
  title: string;
  slug: string;
  categoryName: string;
  subcategoryName: string | null;
  formatName: string;
  themeName: string;
  themePrimaryHex: string;
  width: number;
  height: number;
  unit: string;
  orientation: string;
  ratio: string;
  canvaUrl: string;
  coverUrl: string;
  thumbUrl: string;
  status: string;
  isFeatured: boolean;
  isRecommended: boolean;
  useCount: number;
  isFavorited: boolean;
}

const SKIP_CANVA_MODAL_KEY = "spensada_skip_canva_reminder";

export function CanvaConfirmModal({
  open,
  onClose,
  templateId,
  templateTitle,
  canvaUrl,
}: {
  open: boolean;
  onClose: () => void;
  templateId: string;
  templateTitle: string;
  canvaUrl: string;
}) {
  const [dontAskAgain, setDontAskAgain] = useState(false);
  const [opening, setOpening] = useState(false);

  const handleConfirm = async () => {
    setOpening(true);
    try {
      if (dontAskAgain) {
        window.localStorage.setItem(SKIP_CANVA_MODAL_KEY, "1");
      }
      await apiRequest(`/api/templates/${templateId}/open-canva`, { method: "POST" });
    } catch {
      // Non-blocking usage metric
    } finally {
      setOpening(false);
      window.open(canvaUrl, "_blank", "noopener,noreferrer");
      onClose();
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Lanjutkan Pengeditan di Canva"
      subtitle={templateTitle}
    >
      <div className="space-y-4">
        <Callout title="Penting: Buat Salinan Terlebih Dahulu">
          Template akan dibuka di Canva pada tab baru. Gunakan tombol{" "}
          <strong className="text-[#0A0A0A]">Use template / Buat Salinan (Make a Copy)</strong>{" "}
          sebelum mengubah teks atau foto agar desain master SMP Negeri 1 Dawe tidak tertimpa.
        </Callout>
        <label className="flex cursor-pointer items-center gap-2.5 text-[13px] text-[#404040]">
          <input
            type="checkbox"
            checked={dontAskAgain}
            onChange={(e) => setDontAskAgain(e.target.checked)}
            className="h-4 w-4 rounded border-[#BDBDBD] accent-[#0A0A0A]"
          />
          Jangan tampilkan pengingat pop-up ini lagi di perangkat ini
        </label>
        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="ds-btn-secondary">
            Batal
          </button>
          <button
            type="button"
            disabled={opening}
            onClick={handleConfirm}
            className="ds-btn-primary"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            {opening ? "Membuka Canva..." : "Buka Template di Canva"}
          </button>
        </div>
      </div>
    </Modal>
  );
}

export async function triggerOpenCanva(
  template: { id: string; title: string; canvaUrl: string },
  openModalCallback: () => void,
) {
  if (window.localStorage.getItem(SKIP_CANVA_MODAL_KEY) === "1") {
    try {
      await apiRequest(`/api/templates/${template.id}/open-canva`, { method: "POST" });
    } catch {
      // Ignore tracking failure
    }
    window.open(template.canvaUrl, "_blank", "noopener,noreferrer");
    return;
  }
  openModalCallback();
}

export function LightboxModal({
  open,
  onClose,
  imageUrl,
  title,
  caption,
}: {
  open: boolean;
  onClose: () => void;
  imageUrl: string;
  title: string;
  caption?: string;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} subtitle={caption} maxWidthClass="max-w-5xl">
      <div className="flex flex-col items-center justify-center rounded-md border border-[#E5E5E5] bg-[#F5F5F5] p-4">
        <img
          src={imageUrl}
          alt={title}
          className="max-h-[72vh] w-auto max-w-full rounded border border-[#E0E0E0] object-contain shadow-sm"
        />
      </div>
    </Modal>
  );
}

export function TemplateCard({
  item,
  viewMode = "framed",
  onToggleFavorite,
}: {
  item: TemplateCardItem;
  viewMode?: "framed" | "masonry" | "list";
  onToggleFavorite?: (id: string) => void;
}) {
  const { navigate } = useRouter();
  const [zoomOpen, setZoomOpen] = useState(false);

  if (viewMode === "list") {
    return (
      <div className="ds-card-hover group flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center">
        <button
          type="button"
          onClick={() => navigate(`/templates/${item.slug}`)}
          className="flex h-24 w-full shrink-0 items-center justify-center overflow-hidden rounded border border-[#E5E5E5] bg-[#F5F5F5] p-2 sm:w-40"
        >
          <img
            src={item.thumbUrl}
            alt={item.title}
            loading="lazy"
            className="max-h-full max-w-full object-contain transition-transform duration-150 group-hover:scale-[1.02]"
          />
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="ds-code">{item.code}</span>
            <TemplateStatusBadge status={item.status} />
            {item.isRecommended ? (
              <span className="rounded border border-[#0A0A0A] bg-white px-1.5 py-0.5 font-mono text-[10.5px] font-medium text-[#0A0A0A] uppercase">
                Pilihan
              </span>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => navigate(`/templates/${item.slug}`)}
            className="mt-1 block text-left text-[15px] font-semibold text-[#0A0A0A] hover:underline"
          >
            {item.title}
          </button>
          <p className="mt-0.5 text-[12.5px] text-[#525252]">
            {item.categoryName} • {item.formatName}{" "}
            <span className="font-mono text-[11.5px] text-[#737373]">
              ({item.width}×{item.height} {item.unit})
            </span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          {onToggleFavorite ? (
            <button
              type="button"
              onClick={() => onToggleFavorite(item.id)}
              className={`flex h-9 w-9 items-center justify-center rounded-md border transition-colors ${
                item.isFavorited
                  ? "border-[#0A0A0A] bg-[#0A0A0A] text-white"
                  : "border-[#D4D4D4] bg-white text-[#525252] hover:border-[#0A0A0A] hover:text-[#0A0A0A]"
              }`}
              aria-label="Simpan ke favorit"
            >
              <Heart className={`h-4 w-4 ${item.isFavorited ? "fill-current" : ""}`} />
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => navigate(`/templates/${item.slug}`)}
            className="ds-btn-primary"
          >
            Lihat Detail
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <article className="ds-card-hover group flex flex-col overflow-hidden">
        <div
          className={`relative flex items-center justify-center overflow-hidden border-b border-[#EDEDED] bg-[#F5F5F5] p-3 ${
            viewMode === "framed" ? "aspect-[4/3]" : ""
          }`}
        >
          <button
            type="button"
            onClick={() => navigate(`/templates/${item.slug}`)}
            className="flex h-full w-full items-center justify-center focus:outline-none"
          >
            <img
              src={item.thumbUrl}
              alt={item.title}
              loading="lazy"
              className={`rounded border border-[#E5E5E5] transition-transform duration-150 group-hover:scale-[1.02] ${
                viewMode === "framed"
                  ? "max-h-full max-w-full object-contain"
                  : "h-auto w-full object-contain"
              }`}
            />
          </button>

          <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1">
            <TemplateStatusBadge status={item.status} />
          </div>

          <div className="absolute top-2.5 right-2.5 flex items-center gap-1">
            <button
              type="button"
              onClick={() => setZoomOpen(true)}
              className="flex h-8 w-8 items-center justify-center rounded-md border border-[#D4D4D4] bg-white text-[#262626] transition-colors hover:border-[#0A0A0A] hover:text-[#0A0A0A]"
              title="Perbesar preview"
              aria-label="Perbesar preview"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
            {onToggleFavorite ? (
              <button
                type="button"
                onClick={() => onToggleFavorite(item.id)}
                className={`flex h-8 w-8 items-center justify-center rounded-md border transition-colors ${
                  item.isFavorited
                    ? "border-[#0A0A0A] bg-[#0A0A0A] text-white"
                    : "border-[#D4D4D4] bg-white text-[#262626] hover:border-[#0A0A0A] hover:text-[#0A0A0A]"
                }`}
                title="Simpan ke Favorit"
                aria-label="Simpan ke Favorit"
              >
                <Heart className={`h-3.5 w-3.5 ${item.isFavorited ? "fill-current" : ""}`} />
              </button>
            ) : null}
          </div>
        </div>

        <div className="flex flex-1 flex-col p-3.5">
          <div className="flex items-center justify-between gap-2 text-[11.5px] text-[#737373]">
            <span className="font-mono font-medium text-[#404040]">{item.code}</span>
            <span className="truncate font-medium text-[#525252]">{item.formatName}</span>
          </div>

          <button
            type="button"
            onClick={() => navigate(`/templates/${item.slug}`)}
            className="mt-1.5 line-clamp-2 text-left text-[14.5px] leading-snug font-semibold text-[#0A0A0A] hover:underline"
          >
            {item.title}
          </button>

          <p className="mt-1 truncate text-[12px] text-[#737373]">
            {item.categoryName}
            {item.subcategoryName ? ` / ${item.subcategoryName}` : ""}
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11.5px] text-[#404040]">
            <span className="rounded border border-[#E5E5E5] bg-[#FAFAFA] px-2 py-0.5 font-medium">
              {item.themeName}
            </span>
            <span className="inline-flex items-center gap-1 rounded border border-[#E5E5E5] bg-[#FAFAFA] px-2 py-0.5 font-mono text-[11px]">
              <Ruler className="h-3 w-3 text-[#737373]" />
              {item.width}×{item.height} {item.unit}
            </span>
          </div>

          <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#EDEDED] pt-3">
            <span className="font-mono text-[11px] text-[#737373]">{item.useCount}× dibuka</span>
            <button
              type="button"
              onClick={() => navigate(`/templates/${item.slug}`)}
              className="ds-btn-secondary min-h-[32px] px-3 text-[12px] font-semibold"
            >
              Detail
            </button>
          </div>
        </div>
      </article>

      <LightboxModal
        open={zoomOpen}
        onClose={() => setZoomOpen(false)}
        imageUrl={item.coverUrl}
        title={`${item.code} — ${item.title}`}
        caption={`${item.formatName} • ${item.width} × ${item.height} ${item.unit} (${item.ratio})`}
      />
    </>
  );
}
