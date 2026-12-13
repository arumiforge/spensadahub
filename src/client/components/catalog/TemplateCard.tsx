import { ExternalLink, Heart, Maximize2, Ruler, Sparkles } from "lucide-react";
import { useState } from "react";
import { apiRequest } from "../../lib/api";
import { useRouter } from "../../lib/router";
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
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          <p className="font-bold">Penting: Buat Salinan Terlebih Dahulu</p>
          <p className="mt-1 leading-relaxed text-amber-900">
            Template akan dibuka di Canva pada tab baru. Gunakan tombol{" "}
            <span className="font-semibold">Use template / Buat Salinan (Make a Copy)</span> sebelum
            mengubah teks atau foto agar desain master SMP Negeri 1 Dawe tidak tertimpa.
          </p>
        </div>
        <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={dontAskAgain}
            onChange={(e) => setDontAskAgain(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-[#0F2942]"
          />
          Jangan tampilkan pengingat pop-up ini lagi di perangkat ini
        </label>
        <div className="flex flex-wrap justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={opening}
            onClick={handleConfirm}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#0F2942] px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#163A5F] disabled:opacity-60"
          >
            <ExternalLink className="h-4 w-4" />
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
      <div className="flex flex-col items-center justify-center rounded-xl bg-slate-100 p-4">
        <img
          src={imageUrl}
          alt={title}
          className="max-h-[72vh] w-auto max-w-full rounded-lg object-contain shadow-md"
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
      <div className="group flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 transition hover:border-slate-300 hover:shadow-sm sm:flex-row sm:items-center">
        <button
          type="button"
          onClick={() => navigate(`/templates/${item.slug}`)}
          className="flex h-24 w-full shrink-0 items-center justify-center overflow-hidden rounded-xl bg-slate-100 p-2 sm:w-40"
        >
          <img
            src={item.thumbUrl}
            alt={item.title}
            loading="lazy"
            className="max-h-full max-w-full object-contain transition group-hover:scale-[1.02]"
          />
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
              {item.code}
            </span>
            <TemplateStatusBadge status={item.status} />
            {item.isRecommended ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">
                <Sparkles className="h-3 w-3" /> Pilihan
              </span>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => navigate(`/templates/${item.slug}`)}
            className="mt-1 block text-left text-base font-bold text-slate-900 hover:text-[#1D4ED8]"
          >
            {item.title}
          </button>
          <p className="mt-0.5 text-sm text-slate-600">
            {item.categoryName} • {item.formatName} ({item.width} × {item.height} {item.unit})
          </p>
        </div>
        <div className="flex items-center gap-2">
          {onToggleFavorite ? (
            <button
              type="button"
              onClick={() => onToggleFavorite(item.id)}
              className={`flex h-10 w-10 items-center justify-center rounded-xl border transition ${
                item.isFavorited
                  ? "border-rose-200 bg-rose-50 text-rose-600"
                  : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
              }`}
              aria-label="Simpan ke favorit"
            >
              <Heart className={`h-4 w-4 ${item.isFavorited ? "fill-current" : ""}`} />
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => navigate(`/templates/${item.slug}`)}
            className="min-h-[40px] rounded-xl bg-[#0F2942] px-4 py-2 text-sm font-semibold text-white hover:bg-[#163A5F]"
          >
            Lihat Detail
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <article className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md">
        <div
          className={`relative flex items-center justify-center overflow-hidden bg-slate-100 p-3 ${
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
              className={`rounded-lg shadow-xs transition duration-200 group-hover:scale-[1.02] ${
                viewMode === "framed"
                  ? "max-h-full max-w-full object-contain"
                  : "h-auto w-full object-contain"
              }`}
            />
          </button>

          <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5">
            <TemplateStatusBadge status={item.status} />
          </div>

          <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setZoomOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200/80 bg-white/95 text-slate-600 shadow-xs transition hover:bg-white hover:text-[#0F2942]"
              title="Perbesar preview"
              aria-label="Perbesar preview"
            >
              <Maximize2 className="h-4 w-4" />
            </button>
            {onToggleFavorite ? (
              <button
                type="button"
                onClick={() => onToggleFavorite(item.id)}
                className={`flex h-9 w-9 items-center justify-center rounded-lg border shadow-xs transition ${
                  item.isFavorited
                    ? "border-rose-200 bg-rose-50 text-rose-600"
                    : "border-slate-200/80 bg-white/95 text-slate-600 hover:bg-white hover:text-rose-600"
                }`}
                title="Simpan ke Favorit"
                aria-label="Simpan ke Favorit"
              >
                <Heart className={`h-4 w-4 ${item.isFavorited ? "fill-current" : ""}`} />
              </button>
            ) : null}
          </div>
        </div>

        <div className="flex flex-1 flex-col p-4">
          <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
            <span className="font-mono font-semibold text-slate-600">{item.code}</span>
            <span className="truncate font-medium text-slate-600">{item.formatName}</span>
          </div>

          <button
            type="button"
            onClick={() => navigate(`/templates/${item.slug}`)}
            className="mt-1.5 line-clamp-2 text-left text-base font-bold text-slate-900 hover:text-[#1D4ED8]"
          >
            {item.title}
          </button>

          <p className="mt-1 truncate text-xs font-medium text-slate-500">
            {item.categoryName}
            {item.subcategoryName ? ` → ${item.subcategoryName}` : ""}
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2 py-1 font-medium">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: item.themePrimaryHex }}
              />
              {item.themeName}
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 font-medium">
              <Ruler className="h-3 w-3 text-slate-500" />
              {item.width} × {item.height} {item.unit}
            </span>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
            <span className="text-xs text-slate-500">{item.useCount}× dibuka</span>
            <button
              type="button"
              onClick={() => navigate(`/templates/${item.slug}`)}
              className="min-h-[40px] rounded-xl bg-[#0F2942] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#163A5F]"
            >
              Lihat Detail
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
