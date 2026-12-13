import { useMutation, useQuery } from "@tanstack/react-query";
import { Filter, LayoutGrid, LayoutList, PlusCircle, Rows3, Search, Share2, X } from "lucide-react";
import { useState } from "react";
import { TemplateCard, type TemplateCardItem } from "../components/catalog/TemplateCard";
import { useToast } from "../components/ui/ToastProvider";
import { apiRequest, apiRequestWithMeta, queryClient } from "../lib/api";
import { useAppSession } from "../lib/auth-context";
import { useRouter } from "../lib/router";

export function CatalogPage({ favoritesOnly = false }: { favoritesOnly?: boolean }) {
  const { taxonomies } = useAppSession();
  const { searchParams, setSearchParams, navigate } = useRouter();
  const { toast } = useToast();

  const [viewMode, setViewMode] = useState<"framed" | "masonry" | "list">("framed");

  const q = searchParams.get("q") ?? "";
  const category = searchParams.get("category") ?? "";
  const subcategory = searchParams.get("subcategory") ?? "";
  const format = searchParams.get("format") ?? "";
  const theme = searchParams.get("theme") ?? "";
  const orientation = searchParams.get("orientation") ?? "";
  const status = searchParams.get("status") ?? "";
  const sort = searchParams.get("sort") ?? "featured";
  const page = Number.parseInt(searchParams.get("page") ?? "1", 10) || 1;

  const [draftQ, setDraftQ] = useState(q);

  const apiParams = new URLSearchParams();
  if (q) apiParams.set("q", q);
  if (category) apiParams.set("category", category);
  if (subcategory) apiParams.set("subcategory", subcategory);
  if (format) apiParams.set("format", format);
  if (theme) apiParams.set("theme", theme);
  if (orientation) apiParams.set("orientation", orientation);
  if (status) apiParams.set("status", status);
  if (sort) apiParams.set("sort", sort);
  if (favoritesOnly) apiParams.set("favorites", "1");
  apiParams.set("page", String(page));
  apiParams.set("pageSize", "24");

  const { data, isLoading } = useQuery({
    queryKey: ["templates-catalog", apiParams.toString()],
    queryFn: () => apiRequestWithMeta<TemplateCardItem[]>(`/api/templates?${apiParams.toString()}`),
  });

  const favMutation = useMutation({
    mutationFn: (id: string) =>
      apiRequest<{ isFavorited: boolean }>(`/api/templates/${id}/favorite`, { method: "POST" }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["templates-catalog"] });
      queryClient.invalidateQueries({ queryKey: ["home-overview"] });
      toast("info", res.isFavorited ? "Disimpan ke Favorit Saya" : "Dihapus dari Favorit");
    },
  });

  const parentCategories = (taxonomies?.categories ?? []).filter((c) => !c.parentId);
  const selectedCatObj = parentCategories.find((c) => c.slug === category || c.id === category);
  const childCategories = selectedCatObj
    ? (taxonomies?.categories ?? []).filter((c) => c.parentId === selectedCatObj.id)
    : [];

  const hasFilters = Boolean(
    q || category || subcategory || format || theme || orientation || status,
  );

  const clearAllFilters = () => {
    setDraftQ("");
    setSearchParams({
      q: null,
      category: null,
      subcategory: null,
      format: null,
      theme: null,
      orientation: null,
      status: null,
      page: null,
    });
  };

  const copyShareUrl = async () => {
    await navigator.clipboard.writeText(window.location.href);
    toast("success", "Tautan filter katalog disalin", "Siap dibagikan ke grup WhatsApp guru.");
  };

  const items = data?.data ?? [];
  const meta = data?.meta;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            {favoritesOnly ? "Template Favorit Saya" : "Katalog Semua Template"}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {favoritesOnly
              ? "Kumpulan template resmi yang Anda tandai untuk akses cepat."
              : "Cari dan saring template resmi SMP Negeri 1 Dawe berdasarkan kegiatan, format, atau warna."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={copyShareUrl}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Share2 className="h-4 w-4" /> Bagikan Filter
          </button>

          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setViewMode("framed")}
              className={`flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold ${
                viewMode === "framed"
                  ? "bg-[#0F2942] text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
              title="Framed Canvas Grid (Proporsi Utuh)"
            >
              <LayoutGrid className="h-3.5 w-3.5" /> Rapi
            </button>
            <button
              type="button"
              onClick={() => setViewMode("masonry")}
              className={`flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold ${
                viewMode === "masonry"
                  ? "bg-[#0F2942] text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
              title="Masonry View ala Canva"
            >
              <Rows3 className="h-3.5 w-3.5" /> Masonry
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold ${
                viewMode === "list"
                  ? "bg-[#0F2942] text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
              title="Tampilan Daftar"
            >
              <LayoutList className="h-3.5 w-3.5" /> Daftar
            </button>
          </div>
        </div>
      </div>

      {/* Filter Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3.5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setSearchParams({ q: draftQ.trim() || null, page: null });
          }}
          className="flex flex-col gap-2.5 sm:flex-row"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={draftQ}
              onChange={(e) => setDraftQ(e.target.value)}
              placeholder="Cari judul, kata kunci (mis. MPLS, guru, banner), atau kode TPL-DAWE..."
              className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 pr-4 pl-10 text-sm focus:border-[#0F2942] focus:bg-white focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="min-h-[42px] rounded-xl bg-[#0F2942] px-5 text-sm font-semibold text-white hover:bg-[#163A5F]"
          >
            Cari
          </button>
        </form>

        <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
          <select
            aria-label="Filter Kategori"
            value={category}
            onChange={(e) =>
              setSearchParams({
                category: e.target.value || null,
                subcategory: null,
                page: null,
              })
            }
            className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700"
          >
            <option value="">Semua Kategori</option>
            {parentCategories.map((c) => (
              <option key={c.id} value={c.slug}>
                {c.codeNum}. {c.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter Subkategori"
            value={subcategory}
            disabled={!childCategories.length}
            onChange={(e) => setSearchParams({ subcategory: e.target.value || null, page: null })}
            className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 disabled:bg-slate-50 disabled:text-slate-400"
          >
            <option value="">Semua Subkategori</option>
            {childCategories.map((sc) => (
              <option key={sc.id} value={sc.slug}>
                {sc.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter Format"
            value={format}
            onChange={(e) => setSearchParams({ format: e.target.value || null, page: null })}
            className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700"
          >
            <option value="">Semua Format</option>
            {(taxonomies?.formats ?? []).map((f) => (
              <option key={f.id} value={f.slug}>
                {f.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter Tema Warna"
            value={theme}
            onChange={(e) => setSearchParams({ theme: e.target.value || null, page: null })}
            className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700"
          >
            <option value="">Semua Tema Warna</option>
            {(taxonomies?.themes ?? []).map((t) => (
              <option key={t.id} value={t.slug}>
                {t.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter Orientasi"
            value={orientation}
            onChange={(e) => setSearchParams({ orientation: e.target.value || null, page: null })}
            className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700"
          >
            <option value="">Semua Orientasi</option>
            <option value="landscape">Landscape</option>
            <option value="portrait">Portrait</option>
            <option value="square">Square</option>
          </select>

          <select
            aria-label="Urutkan"
            value={sort}
            onChange={(e) => setSearchParams({ sort: e.target.value, page: null })}
            className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700"
          >
            <option value="featured">Pilihan Utama</option>
            <option value="popular">Paling Populer</option>
            <option value="recent">Terbaru</option>
            <option value="title">Abjad A–Z</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Filter className="h-3.5 w-3.5" />
            Menampilkan <strong className="text-slate-800">{meta?.total ?? items.length}</strong>{" "}
            template
          </span>
          {hasFilters ? (
            <button
              type="button"
              onClick={clearAllFilters}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-200"
            >
              <X className="h-3.5 w-3.5" /> Reset Semua Filter
            </button>
          ) : null}
        </div>
      </div>

      {/* Results */}
      {isLoading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <div key={n} className="h-80 animate-pulse rounded-2xl bg-slate-200/70" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <h3 className="text-lg font-extrabold text-slate-900">
            {q ? "Template tidak ditemukan." : "Belum ada template untuk kategori ini."}
          </h3>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">
            Coba kata kunci lain atau hapus sebagian filter. Jika desain yang dibutuhkan belum
            tersedia, ajukan permintaan ke Tim Publikasi Sekolah.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            {hasFilters ? (
              <button
                type="button"
                onClick={clearAllFilters}
                className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Lihat Semua Template
              </button>
            ) : null}
            <button
              type="button"
              onClick={() =>
                navigate(`/guide${q ? `?requestTitle=${encodeURIComponent(q)}` : ""}#request`)
              }
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#0F2942] px-5 text-sm font-semibold text-white hover:bg-[#163A5F]"
            >
              <PlusCircle className="h-4 w-4" /> Ajukan Request Template Baru
            </button>
          </div>
        </div>
      ) : viewMode === "masonry" ? (
        <div className="columns-1 gap-5 space-y-5 sm:columns-2 lg:columns-3 xl:columns-4">
          {items.map((item) => (
            <div key={item.id} className="break-inside-avoid">
              <TemplateCard
                item={item}
                viewMode="masonry"
                onToggleFavorite={(id) => favMutation.mutate(id)}
              />
            </div>
          ))}
        </div>
      ) : viewMode === "list" ? (
        <div className="space-y-3">
          {items.map((item) => (
            <TemplateCard
              key={item.id}
              item={item}
              viewMode="list"
              onToggleFavorite={(id) => favMutation.mutate(id)}
            />
          ))}
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {items.map((item) => (
            <TemplateCard
              key={item.id}
              item={item}
              viewMode="framed"
              onToggleFavorite={(id) => favMutation.mutate(id)}
            />
          ))}
        </div>
      )}

      {/* Pagination */}
      {meta && meta.totalPages > 1 ? (
        <div className="flex items-center justify-center gap-2 pt-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setSearchParams({ page: String(page - 1) })}
            className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 disabled:opacity-40"
          >
            Sebelumnya
          </button>
          <span className="px-3 text-sm font-semibold text-slate-600">
            Halaman {page} dari {meta.totalPages}
          </span>
          <button
            type="button"
            disabled={page >= meta.totalPages}
            onClick={() => setSearchParams({ page: String(page + 1) })}
            className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 disabled:opacity-40"
          >
            Berikutnya
          </button>
        </div>
      ) : null}
    </div>
  );
}
