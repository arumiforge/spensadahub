import { useQuery } from "@tanstack/react-query";
import { Calendar, CheckSquare, Layers, LayoutTemplate, Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { apiRequest } from "../../lib/api";
import { useRouter } from "../../lib/router";

interface SearchHit {
  entityType: string;
  entityId: string;
  code: string;
  title: string;
  subtitle: string;
  href: string;
}

interface GlobalSearchResult {
  templates: SearchHit[];
  packs: SearchHit[];
  events: SearchHit[];
  tasks: SearchHit[];
}

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { navigate } = useRouter();
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(query.trim()), 180);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    window.requestAnimationFrame(() => inputRef.current?.focus());
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const { data, isFetching } = useQuery({
    queryKey: ["global-search", debounced],
    queryFn: () => apiRequest<GlobalSearchResult>(`/api/search?q=${encodeURIComponent(debounced)}`),
    enabled: open && debounced.length > 0,
  });

  if (!open) return null;

  const goTo = (href: string) => {
    onClose();
    setQuery("");
    navigate(href);
  };

  const groups: Array<{
    key: keyof GlobalSearchResult;
    label: string;
    icon: typeof LayoutTemplate;
  }> = [
    { key: "templates", label: "Template Desain", icon: LayoutTemplate },
    { key: "packs", label: "Template Packs", icon: Layers },
    { key: "events", label: "Kegiatan Sekolah", icon: Calendar },
    { key: "tasks", label: "Tugas Desain", icon: CheckSquare },
  ];

  const hasAny =
    data &&
    (data.templates.length > 0 ||
      data.packs.length > 0 ||
      data.events.length > 0 ||
      data.tasks.length > 0);

  return (
    <div className="no-print fixed inset-0 z-50 flex items-start justify-center bg-black/45 p-4 pt-16 backdrop-blur-[1px]">
      <div className="fixed inset-0" onClick={onClose} />
      <div className="relative z-10 w-full max-w-2xl overflow-hidden rounded-lg border border-[#BDBDBD] bg-white shadow-2xl">
        <div className="flex items-center gap-3 border-b border-[#E5E5E5] px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-[#737373]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && query.trim()) {
                goTo(`/templates?q=${encodeURIComponent(query.trim())}`);
              }
            }}
            placeholder="Cari resource, kode TPL-DAWE, kegiatan, atau format..."
            className="w-full bg-transparent text-[14px] text-[#0A0A0A] placeholder:text-[#8A8A8A] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-md text-[#737373] transition-colors hover:bg-[#F2F2F2] hover:text-[#0A0A0A]"
            aria-label="Tutup pencarian"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-3">
          {!debounced ? (
            <div className="space-y-3 p-2.5 text-[13px] text-[#525252]">
              <p className="font-mono text-[11px] font-semibold tracking-[0.05em] text-[#737373] uppercase">
                Saran Pencarian Cepat
              </p>
              <div className="flex flex-wrap gap-1.5">
                {[
                  "MPLS",
                  "Hari Guru",
                  "Banner",
                  "Pilketos",
                  "Sertifikat",
                  "Class Meeting",
                  "Instagram",
                ].map((kw) => (
                  <button
                    key={kw}
                    type="button"
                    onClick={() => setQuery(kw)}
                    className="rounded border border-[#E0E0E0] bg-[#FAFAFA] px-2.5 py-1 text-[12px] font-medium text-[#262626] transition-colors hover:border-[#0A0A0A] hover:bg-white"
                  >
                    {kw}
                  </button>
                ))}
              </div>
            </div>
          ) : isFetching && !data ? (
            <div className="p-6 text-center text-[13px] text-[#737373]">
              Mencari di indeks D1 FTS5 SPENSADA HUB...
            </div>
          ) : !hasAny ? (
            <div className="p-6 text-center">
              <p className="text-[13.5px] font-semibold text-[#0A0A0A]">
                Hasil untuk "{debounced}" tidak ditemukan.
              </p>
              <p className="mt-1 text-[12px] text-[#525252]">
                Coba kata kunci lain atau ajukan Request Template Baru ke tim publikasi.
              </p>
              <button
                type="button"
                onClick={() => goTo(`/guide?requestTitle=${encodeURIComponent(debounced)}#request`)}
                className="ds-btn-primary mt-3"
              >
                + Ajukan Request Template "{debounced}"
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {groups.map((grp) => {
                const list = data?.[grp.key] ?? [];
                if (list.length === 0) return null;
                const Icon = grp.icon;
                return (
                  <div key={grp.key}>
                    <p className="px-2 pb-1 font-mono text-[10.5px] font-semibold tracking-[0.06em] text-[#737373] uppercase">
                      {grp.label}
                    </p>
                    <div className="space-y-0.5">
                      {list.map((hit) => (
                        <button
                          key={`${hit.entityType}-${hit.entityId}`}
                          type="button"
                          onClick={() => goTo(hit.href)}
                          className="flex w-full items-center gap-3 rounded-md px-2.5 py-2 text-left transition-colors hover:bg-[#F5F5F5]"
                        >
                          <Icon className="h-4 w-4 shrink-0 text-[#0A0A0A]" />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="ds-code">{hit.code}</span>
                              <span className="truncate text-[13px] font-semibold text-[#0A0A0A]">
                                {hit.title}
                              </span>
                            </div>
                            <p className="truncate text-[12px] text-[#525252]">{hit.subtitle}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[#EDEDED] bg-[#FAFAFA] px-4 py-2 text-[11px] text-[#737373]">
          <span>Tekan Enter untuk membuka hasil pencarian penuh di Katalog</span>
          <span className="font-mono">ESC untuk tutup</span>
        </div>
      </div>
    </div>
  );
}
