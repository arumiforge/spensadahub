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
    <div className="no-print fixed inset-0 z-50 flex items-start justify-center bg-slate-900/50 p-4 pt-16 backdrop-blur-[2px]">
      <div className="fixed inset-0" onClick={onClose} />
      <div className="relative z-10 w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3.5">
          <Search className="h-5 w-5 shrink-0 text-slate-400" />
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
            placeholder="Cari nama template, kode TPL-DAWE, kegiatan, atau format..."
            className="w-full bg-transparent text-base text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-3">
          {!debounced ? (
            <div className="space-y-3 p-3 text-sm text-slate-600">
              <p className="font-semibold text-slate-700">Saran Pencarian Cepat</p>
              <div className="flex flex-wrap gap-2">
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
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-slate-300 hover:bg-slate-100"
                  >
                    {kw}
                  </button>
                ))}
              </div>
            </div>
          ) : isFetching && !data ? (
            <div className="p-6 text-center text-sm text-slate-500">
              Mencari di arsip SPENSADA HUB...
            </div>
          ) : !hasAny ? (
            <div className="p-6 text-center">
              <p className="text-sm font-semibold text-slate-800">
                Hasil untuk "{debounced}" tidak ditemukan.
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Coba kata kunci lain atau ajukan Request Template Baru ke tim publikasi.
              </p>
              <button
                type="button"
                onClick={() => goTo(`/guide?requestTitle=${encodeURIComponent(debounced)}#request`)}
                className="mt-3 rounded-xl bg-[#0F2942] px-4 py-2 text-xs font-semibold text-white hover:bg-[#163A5F]"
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
                    <p className="px-2 pb-1 text-xs font-bold tracking-wide text-slate-500 uppercase">
                      {grp.label}
                    </p>
                    <div className="space-y-1">
                      {list.map((hit) => (
                        <button
                          key={`${hit.entityType}-${hit.entityId}`}
                          type="button"
                          onClick={() => goTo(hit.href)}
                          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-slate-100"
                        >
                          <Icon className="h-4 w-4 shrink-0 text-[#0F2942]" />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="rounded bg-slate-200/70 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                                {hit.code}
                              </span>
                              <span className="truncate text-sm font-semibold text-slate-900">
                                {hit.title}
                              </span>
                            </div>
                            <p className="truncate text-xs text-slate-500">{hit.subtitle}</p>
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
      </div>
    </div>
  );
}
