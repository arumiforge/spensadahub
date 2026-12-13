import { useQuery } from "@tanstack/react-query";
import { ArrowRight, ExternalLink, Layers } from "lucide-react";
import { BackButton, Breadcrumb } from "../components/layout/AppShell";
import { apiRequest } from "../lib/api";
import { useRouter } from "../lib/router";

interface PackSummary {
  id: string;
  code: string;
  title: string;
  slug: string;
  description: string;
  categoryName: string;
  themeName: string;
  themePrimaryHex: string;
  itemCount: number;
  items: Array<{
    id: string;
    templateId: string;
    itemLabel: string;
    templateCode: string;
    templateTitle: string;
    templateSlug: string;
    formatName: string;
    canvaUrl: string;
    thumbUrl: string;
  }>;
}

export function PacksPage() {
  const { navigate } = useRouter();
  const { data: packs, isLoading } = useQuery({
    queryKey: ["template-packs"],
    queryFn: () => apiRequest<PackSummary[]>("/api/packs"),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Template Packs Sekolah</h1>
        <p className="mt-1 text-sm text-slate-600">
          Paket lengkap satu kegiatan yang menyatukan Banner, Poster, IG Feed, Story, WhatsApp, dan
          Sertifikat dalam tema visual seragam.
        </p>
      </div>

      {isLoading ? (
        <div className="grid gap-5 md:grid-cols-2">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-56 animate-pulse rounded-3xl bg-slate-200/70" />
          ))}
        </div>
      ) : !packs?.length ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
          Belum ada Template Pack tersedia.
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {packs.map((pack) => (
            <div
              key={pack.id}
              className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 shadow-2xs transition hover:border-slate-300 hover:shadow-md"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-bold text-slate-700">
                    <Layers className="h-3.5 w-3.5 text-[#0F2942]" /> {pack.code}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: pack.themePrimaryHex }}
                    />
                    {pack.themeName}
                  </span>
                </div>

                <h2 className="mt-3 text-lg font-extrabold text-slate-900">{pack.title}</h2>
                <p className="mt-1 text-sm text-slate-600">{pack.description}</p>

                <div className="mt-4 grid grid-cols-3 gap-2">
                  {pack.items.slice(0, 3).map((item) => (
                    <div
                      key={item.id}
                      className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-100 p-1.5"
                    >
                      <img
                        src={item.thumbUrl}
                        alt={item.templateTitle}
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                <span className="text-xs font-bold text-slate-600">
                  {pack.itemCount} template format serasi
                </span>
                <button
                  type="button"
                  onClick={() => navigate(`/packs/${pack.slug}`)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#0F2942] px-4 text-sm font-semibold text-white hover:bg-[#163A5F]"
                >
                  Buka Paket <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

interface PackDetailPayload extends Omit<PackSummary, "items"> {
  items: Array<
    PackSummary["items"][number] & {
      dimensions: string;
      coverUrl: string;
    }
  >;
}

export function PackDetailPage({ idOrSlug }: { idOrSlug: string }) {
  const { navigate } = useRouter();
  const { data: pack, isLoading } = useQuery({
    queryKey: ["pack-detail", idOrSlug],
    queryFn: () => apiRequest<PackDetailPayload>(`/api/packs/${encodeURIComponent(idOrSlug)}`),
  });

  if (isLoading) return <div className="h-80 animate-pulse rounded-3xl bg-slate-200/70" />;
  if (!pack) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-white p-8 text-center">
        <p className="font-bold text-slate-900">Template Pack tidak ditemukan.</p>
        <div className="mt-4">
          <BackButton to="/packs" label="Kembali ke Packs" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Breadcrumb
          items={[
            { label: "Beranda", to: "/" },
            { label: "Template Packs", to: "/packs" },
            { label: pack.code },
          ]}
        />
        <BackButton to="/packs" label="Semua Packs" />
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-bold text-slate-700">
            {pack.code}
          </span>
          <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-800">
            {pack.categoryName}
          </span>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
            Tema: {pack.themeName}
          </span>
        </div>
        <h1 className="mt-3 text-2xl font-extrabold text-slate-900">{pack.title}</h1>
        <p className="mt-1.5 text-sm text-slate-600">{pack.description}</p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {pack.items.map((item) => (
          <div
            key={item.id}
            className="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
          >
            <div>
              <div className="flex aspect-[4/3] items-center justify-center rounded-xl bg-slate-100 p-3">
                <img
                  src={item.thumbUrl}
                  alt={item.templateTitle}
                  className="max-h-full max-w-full rounded object-contain shadow-xs"
                />
              </div>
              <p className="mt-3 text-xs font-bold text-[#1D4ED8] uppercase">{item.itemLabel}</p>
              <h3 className="mt-1 text-base font-bold text-slate-900">{item.templateTitle}</h3>
              <p className="mt-0.5 text-xs text-slate-500">
                {item.templateCode} • {item.formatName} • {item.dimensions}
              </p>
            </div>
            <div className="mt-4 flex gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => navigate(`/templates/${item.templateSlug}`)}
                className="min-h-[40px] flex-1 rounded-xl border border-slate-200 px-3 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Detail
              </button>
              <a
                href={item.canvaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] px-3 text-xs font-bold text-white hover:bg-[#163A5F]"
              >
                <ExternalLink className="h-3.5 w-3.5" /> Canva
              </a>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
