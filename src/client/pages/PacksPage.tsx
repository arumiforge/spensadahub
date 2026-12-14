import { useQuery } from "@tanstack/react-query";
import { ArrowRight, ExternalLink, Layers } from "lucide-react";
import { BackButton, Breadcrumb } from "../components/layout/AppShell";
import { PageHeader } from "../components/ui/ConsolePrimitives";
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
      <PageHeader
        eyebrow="BUNDLES / TEMPLATE PACKS"
        title="School Template Packs"
        description="Complete single-event design bundles uniting Street Banners, Posters, IG Feeds, Stories, WhatsApp Flyers, and Certificates in one consistent visual theme."
      />

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-56 animate-pulse rounded-lg border border-[#E0E0E0] bg-[#F2F2F2]"
            />
          ))}
        </div>
      ) : !packs?.length ? (
        <div className="ds-panel p-8 text-center text-[13.5px] text-[#525252]">
          No Template Packs available yet.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {packs.map((pack) => (
            <div key={pack.id} className="ds-card-hover flex flex-col justify-between p-5">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="ds-code inline-flex items-center gap-1.5">
                    <Layers className="h-3 w-3" /> {pack.code}
                  </span>
                  <span className="rounded border border-[#E0E0E0] bg-[#FAFAFA] px-2 py-0.5 text-[11.5px] font-medium text-[#404040]">
                    {pack.themeName}
                  </span>
                </div>

                <h2 className="mt-3 text-[16px] font-semibold tracking-tight text-[#0A0A0A]">
                  {pack.title}
                </h2>
                <p className="mt-1 text-[13px] text-[#525252]">{pack.description}</p>

                <div className="mt-4 grid grid-cols-3 gap-2">
                  {pack.items.slice(0, 3).map((item) => (
                    <div
                      key={item.id}
                      className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded border border-[#E5E5E5] bg-[#F5F5F5] p-1.5"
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

              <div className="mt-4 flex items-center justify-between border-t border-[#EDEDED] pt-3.5">
                <span className="font-mono text-[12px] font-medium text-[#525252]">
                  {pack.itemCount} matching format {pack.itemCount === 1 ? "template" : "templates"}
                </span>
                <button
                  type="button"
                  onClick={() => navigate(`/packs/${pack.slug}`)}
                  className="ds-btn-primary"
                >
                  Open Pack <ArrowRight className="h-3.5 w-3.5" />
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

  if (isLoading) {
    return <div className="h-80 animate-pulse rounded-lg border border-[#E0E0E0] bg-[#F2F2F2]" />;
  }
  if (!pack) {
    return (
      <div className="ds-panel p-8 text-center">
        <p className="font-semibold text-[#0A0A0A]">Template Pack not found.</p>
        <div className="mt-4">
          <BackButton to="/packs" label="Back to Packs" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E5E5] pb-3.5">
        <Breadcrumb
          items={[
            { label: "Overview", to: "/" },
            { label: "Template Packs", to: "/packs" },
            { label: pack.code },
          ]}
        />
        <BackButton to="/packs" label="All Packs" />
      </div>

      <div className="ds-panel p-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="ds-code">{pack.code}</span>
          <span className="rounded border border-[#D4D4D4] bg-[#FAFAFA] px-2.5 py-0.5 text-[12px] font-medium text-[#0A0A0A]">
            {pack.categoryName}
          </span>
          <span className="rounded border border-[#E0E0E0] bg-white px-2.5 py-0.5 text-[12px] font-medium text-[#525252]">
            Theme: {pack.themeName}
          </span>
        </div>
        <h1 className="mt-3 text-[20px] font-semibold tracking-tight text-[#0A0A0A]">
          {pack.title}
        </h1>
        <p className="mt-1 text-[13.5px] text-[#525252]">{pack.description}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {pack.items.map((item) => (
          <div key={item.id} className="ds-card-hover flex flex-col justify-between p-4">
            <div>
              <div className="flex aspect-[4/3] items-center justify-center rounded border border-[#E5E5E5] bg-[#F5F5F5] p-3">
                <img
                  src={item.thumbUrl}
                  alt={item.templateTitle}
                  className="max-h-full max-w-full rounded border border-[#E0E0E0] object-contain"
                />
              </div>
              <p className="mt-3 font-mono text-[11px] font-semibold text-[#525252] uppercase">
                {item.itemLabel}
              </p>
              <h3 className="mt-1 text-[14.5px] font-semibold text-[#0A0A0A]">
                {item.templateTitle}
              </h3>
              <p className="mt-0.5 font-mono text-[11.5px] text-[#737373]">
                {item.templateCode} • {item.formatName} • {item.dimensions}
              </p>
            </div>
            <div className="mt-4 flex gap-2 border-t border-[#EDEDED] pt-3">
              <button
                type="button"
                onClick={() => navigate(`/templates/${item.templateSlug}`)}
                className="ds-btn-secondary flex-1 text-[12px]"
              >
                Details
              </button>
              <a
                href={item.canvaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="ds-btn-primary flex-1 text-[12px]"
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
