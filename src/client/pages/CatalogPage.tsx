import { useMutation, useQuery } from "@tanstack/react-query";
import { Filter, LayoutGrid, LayoutList, PlusCircle, Rows3, Search, Share2, X } from "lucide-react";
import { useState } from "react";
import { TemplateCard, type TemplateCardItem } from "../components/catalog/TemplateCard";
import { PageHeader } from "../components/ui/ConsolePrimitives";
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
      toast("info", res.isFavorited ? "Saved to My Favorites" : "Removed from Favorites");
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
    toast(
      "success",
      "Catalog filter link copied",
      "Ready to share in your teachers WhatsApp group.",
    );
  };

  const items = data?.data ?? [];
  const meta = data?.meta;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={favoritesOnly ? "COLLECTION / FAVORITES" : "LIBRARY / TEMPLATES"}
        title={favoritesOnly ? "My Favorite Templates" : "All Templates Catalog"}
        description={
          favoritesOnly
            ? "Collection of official templates you have bookmarked for quick access."
            : "Search and filter official SMP Negeri 1 Dawe templates by event, format, or theme."
        }
        actions={
          <>
            <button type="button" onClick={copyShareUrl} className="ds-btn-secondary">
              <Share2 className="h-3.5 w-3.5" /> Share Filter
            </button>

            <div className="ds-segmented">
              <button
                type="button"
                onClick={() => setViewMode("framed")}
                className={viewMode === "framed" ? "ds-seg-btn ds-seg-btn-active" : "ds-seg-btn"}
                title="Framed Canvas Grid (Full Aspect Ratio)"
              >
                <LayoutGrid className="h-3.5 w-3.5" /> Grid
              </button>
              <button
                type="button"
                onClick={() => setViewMode("masonry")}
                className={viewMode === "masonry" ? "ds-seg-btn ds-seg-btn-active" : "ds-seg-btn"}
                title="Masonry View"
              >
                <Rows3 className="h-3.5 w-3.5" /> Masonry
              </button>
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className={viewMode === "list" ? "ds-seg-btn ds-seg-btn-active" : "ds-seg-btn"}
                title="List View"
              >
                <LayoutList className="h-3.5 w-3.5" /> List
              </button>
            </div>
          </>
        }
      />

      {/* Filter Console Bar */}
      <div className="ds-panel space-y-3 p-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setSearchParams({ q: draftQ.trim() || null, page: null });
          }}
          className="flex flex-col gap-2 sm:flex-row"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#737373]" />
            <input
              type="text"
              value={draftQ}
              onChange={(e) => setDraftQ(e.target.value)}
              placeholder="Search title, keywords (e.g., MPLS, teacher, banner), or TPL-DAWE code..."
              className="ds-input bg-[#FAFAFA] pl-9 focus:bg-white"
            />
          </div>
          <button type="submit" className="ds-btn-primary shrink-0 px-5">
            Search
          </button>
        </form>

        <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
          <select
            aria-label="Filter Category"
            value={category}
            onChange={(e) =>
              setSearchParams({
                category: e.target.value || null,
                subcategory: null,
                page: null,
              })
            }
            className="ds-select"
          >
            <option value="">All Categories</option>
            {parentCategories.map((c) => (
              <option key={c.id} value={c.slug}>
                {c.codeNum}. {c.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter Subcategory"
            value={subcategory}
            disabled={!childCategories.length}
            onChange={(e) => setSearchParams({ subcategory: e.target.value || null, page: null })}
            className="ds-select"
          >
            <option value="">All Subcategories</option>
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
            className="ds-select"
          >
            <option value="">All Formats</option>
            {(taxonomies?.formats ?? []).map((f) => (
              <option key={f.id} value={f.slug}>
                {f.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter Color Theme"
            value={theme}
            onChange={(e) => setSearchParams({ theme: e.target.value || null, page: null })}
            className="ds-select"
          >
            <option value="">All Themes</option>
            {(taxonomies?.themes ?? []).map((t) => (
              <option key={t.id} value={t.slug}>
                {t.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter Orientation"
            value={orientation}
            onChange={(e) => setSearchParams({ orientation: e.target.value || null, page: null })}
            className="ds-select"
          >
            <option value="">All Orientations</option>
            <option value="landscape">Landscape</option>
            <option value="portrait">Portrait</option>
            <option value="square">Square</option>
          </select>

          <select
            aria-label="Sort by"
            value={sort}
            onChange={(e) => setSearchParams({ sort: e.target.value, page: null })}
            className="ds-select font-medium"
          >
            <option value="featured">Featured First</option>
            <option value="popular">Most Popular</option>
            <option value="recent">Newest</option>
            <option value="title">Alphabetical A–Z</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EDEDED] pt-2.5 text-[12px] text-[#737373]">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Filter className="h-3.5 w-3.5" />
            Showing{" "}
            <strong className="font-mono text-[#0A0A0A]">{meta?.total ?? items.length}</strong>{" "}
            templates
          </span>
          {hasFilters ? (
            <button
              type="button"
              onClick={clearAllFilters}
              className="ds-btn-ghost min-h-[28px] px-2 text-[12px]"
            >
              <X className="h-3.5 w-3.5" /> Reset All Filters
            </button>
          ) : null}
        </div>
      </div>

      {/* Results */}
      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <div
              key={n}
              className="h-72 animate-pulse rounded-lg border border-[#E0E0E0] bg-[#F2F2F2]"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[#BDBDBD] bg-white p-10 text-center">
          <h3 className="text-[16px] font-semibold text-[#0A0A0A]">
            {q ? "No matching templates found." : "No templates available in this category yet."}
          </h3>
          <p className="mx-auto mt-1.5 max-w-md text-[13px] text-[#525252]">
            Try another keyword or clear some filters. If the design you need does not exist yet,
            submit a request to the School Publication Team.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            {hasFilters ? (
              <button type="button" onClick={clearAllFilters} className="ds-btn-secondary">
                View All Templates
              </button>
            ) : null}
            <button
              type="button"
              onClick={() =>
                navigate(`/guide${q ? `?requestTitle=${encodeURIComponent(q)}` : ""}#request`)
              }
              className="ds-btn-primary"
            >
              <PlusCircle className="h-4 w-4" /> Request New Template
            </button>
          </div>
        </div>
      ) : viewMode === "masonry" ? (
        <div className="columns-1 gap-4 space-y-4 sm:columns-2 lg:columns-3 xl:columns-4">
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
        <div className="space-y-2.5">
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
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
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
            className="ds-btn-secondary"
          >
            Previous
          </button>
          <span className="px-3 font-mono text-[12px] font-medium text-[#525252]">
            Page {page} / {meta.totalPages}
          </span>
          <button
            type="button"
            disabled={page >= meta.totalPages}
            onClick={() => setSearchParams({ page: String(page + 1) })}
            className="ds-btn-secondary"
          >
            Next
          </button>
        </div>
      ) : null}
    </div>
  );
}
