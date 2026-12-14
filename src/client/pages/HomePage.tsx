import { useMutation, useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Award,
  CheckSquare,
  FileImage,
  Flag,
  LayoutTemplate,
  Mail,
  MessageCircle,
  Newspaper,
  Palette,
  Presentation,
  RectangleHorizontal,
  Search,
  Smartphone,
} from "lucide-react";
import { useState } from "react";
import { formatWibRange } from "../../shared/lib/wib";
import { TemplateCard, type TemplateCardItem } from "../components/catalog/TemplateCard";
import { MetricStrip, PageHeader, SectionHeader } from "../components/ui/ConsolePrimitives";
import { useToast } from "../components/ui/ToastProvider";
import { apiRequest, queryClient } from "../lib/api";
import { useAppSession } from "../lib/auth-context";
import { useRouter } from "../lib/router";

interface HomePayload {
  quickFormats: Array<{
    id: string;
    name: string;
    slug: string;
    icon: string;
    defaultWidth: number;
    defaultHeight: number;
    defaultUnit: string;
  }>;
  upcomingEvents: Array<{
    id: string;
    code: string;
    title: string;
    slug: string;
    startDate: string;
    endDate: string;
    categoryName: string;
    totalTasks: number;
    doneTasks: number;
    progressPct: number;
  }>;
  featuredTemplates: TemplateCardItem[];
  popularTemplates: TemplateCardItem[];
  recentTemplates: TemplateCardItem[];
  categories: Array<{
    id: string;
    codeNum: string;
    name: string;
    slug: string;
    description: string;
    templateCount: number;
  }>;
  themes: Array<{
    id: string;
    name: string;
    slug: string;
    primaryHex: string;
    secondaryHex: string;
    accentHex: string;
    bgSoftHex: string;
    usageHint: string;
  }>;
  myActiveTaskCount: number;
}

const FORMAT_ICONS: Record<string, typeof LayoutTemplate> = {
  RectangleHorizontal,
  FileImage,
  Newspaper,
  Instagram: Smartphone,
  MessageCircle,
  Smartphone,
  Presentation,
  Award,
  Mail,
  Flag,
};

export function HomePage() {
  const { brand, user } = useAppSession();
  const { navigate } = useRouter();
  const { toast } = useToast();
  const [searchText, setSearchText] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["home-overview"],
    queryFn: () => apiRequest<HomePayload>("/api/templates/home"),
  });

  const favMutation = useMutation({
    mutationFn: (id: string) =>
      apiRequest<{ isFavorited: boolean }>(`/api/templates/${id}/favorite`, { method: "POST" }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["home-overview"] });
      queryClient.invalidateQueries({ queryKey: ["templates-catalog"] });
      toast("info", res.isFavorited ? "Saved to My Favorites" : "Removed from Favorites");
    },
  });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchText.trim();
    navigate(q ? `/templates?q=${encodeURIComponent(q)}` : "/templates");
  };

  return (
    <div className="space-y-8">
      {/* 1. Console PageHeader */}
      <PageHeader
        eyebrow="WORKSPACE / OVERVIEW"
        title="School Design & Publication Hub"
        description={`Official Canva template catalog, visual identity guidelines, and publication agenda console for ${brand?.schoolName ?? "SMP Negeri 1 Dawe Kudus"}.`}
        actions={
          <>
            <button
              type="button"
              onClick={() => navigate("/brand-kit")}
              className="ds-btn-secondary"
            >
              <Palette className="h-3.5 w-3.5" /> Brand Kit
            </button>
            <button type="button" onClick={() => navigate("/templates")} className="ds-btn-primary">
              Browse Catalog <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </>
        }
      />

      {/* 2. Command Search & PIC Shortcut */}
      <section className="ds-panel p-4">
        <form onSubmit={handleSearch} className="flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#737373]" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search templates, events, TPL-DAWE codes, or design needs..."
              className="ds-input min-h-[40px] pl-9"
            />
          </div>
          <button type="submit" className="ds-btn-primary min-h-[40px] shrink-0 px-5">
            Search Resources
          </button>
        </form>

        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[12px]">
          <span className="font-mono text-[11px] font-medium text-[#737373] uppercase">
            Popular:
          </span>
          {[
            "MPLS",
            "Teacher's Day",
            "Class Meeting",
            "Banner",
            "Instagram",
            "Certificate",
            "Graduation",
          ].map((term) => (
            <button
              key={term}
              type="button"
              onClick={() => navigate(`/templates?q=${encodeURIComponent(term)}`)}
              className="rounded border border-[#E0E0E0] bg-[#FAFAFA] px-2.5 py-0.5 text-[12px] font-medium text-[#262626] transition-colors hover:border-[#0A0A0A] hover:bg-white"
            >
              {term}
            </button>
          ))}
        </div>

        {data && data.myActiveTaskCount > 0 ? (
          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#E0E0E0] border-l-[3px] border-l-[#0A0A0A] bg-[#FAFAFA] px-3.5 py-2.5">
            <div className="flex items-center gap-2 text-[13px] text-[#262626]">
              <CheckSquare className="h-4 w-4 shrink-0 text-[#0A0A0A]" />
              <span>
                Hello <strong className="text-[#0A0A0A]">{user?.name}</strong>, you have{" "}
                <strong className="font-mono text-[#0A0A0A]">
                  {data.myActiveTaskCount} active design{" "}
                  {data.myActiveTaskCount === 1 ? "task" : "tasks"}
                </strong>{" "}
                assigned as PIC.
              </span>
            </div>
            <button
              type="button"
              onClick={() => navigate("/my-tasks")}
              className="ds-btn-secondary min-h-[30px] px-3 text-[12px]"
            >
              Open My Tasks <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : null}
      </section>

      {/* 3. Connected Metric Strip */}
      <MetricStrip
        columns={4}
        items={[
          {
            label: "Standard Categories",
            value: data?.categories.length ?? 15,
            sublabel: "Official publication taxonomy",
            onClick: () => navigate("/templates"),
          },
          {
            label: "Format Presets",
            value: data?.quickFormats.length ?? 10,
            sublabel: "Print-ready & digital sizes",
            onClick: () => navigate("/templates"),
          },
          {
            label: "Upcoming Events",
            value: data?.upcomingEvents.length ?? 0,
            sublabel: "Active AY 2026/2027 calendar",
            onClick: () => navigate("/calendar"),
          },
          {
            label: "Active PIC Tasks",
            value: data?.myActiveTaskCount ?? 0,
            sublabel: "Your account task queue",
            badge: (data?.myActiveTaskCount ?? 0) > 0 ? "ACTIVE" : undefined,
            onClick: () => navigate("/my-tasks"),
          },
        ]}
      />

      {/* 4. Quick Format Matrix */}
      <section className="space-y-3">
        <SectionHeader
          title="What do you want to create?"
          description="Pick an official format preset to get the exact Canva dimensions and proportions."
          action={
            <button
              type="button"
              onClick={() => navigate("/templates")}
              className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#0A0A0A] hover:underline"
            >
              All Formats <ArrowRight className="h-3.5 w-3.5" />
            </button>
          }
        />

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5 lg:grid-cols-10">
          {(data?.quickFormats ?? []).map((fmt) => {
            const Icon = FORMAT_ICONS[fmt.icon] ?? LayoutTemplate;
            return (
              <button
                key={fmt.id}
                type="button"
                onClick={() => navigate(`/templates?format=${encodeURIComponent(fmt.slug)}`)}
                className="ds-card-hover group flex flex-col items-start justify-between gap-2 p-3 text-left"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded border border-[#E5E5E5] bg-[#FAFAFA] text-[#0A0A0A] transition-colors group-hover:border-[#0A0A0A] group-hover:bg-[#0A0A0A] group-hover:text-white">
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0 w-full">
                  <p className="truncate text-[12.5px] font-semibold text-[#0A0A0A]">{fmt.name}</p>
                  <p className="truncate font-mono text-[10.5px] text-[#737373]">
                    {fmt.defaultWidth}×{fmt.defaultHeight} {fmt.defaultUnit}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 5. Upcoming School Events Data Table */}
      <section className="space-y-3">
        <SectionHeader
          title="Upcoming School Events"
          description="Nearest Academic Year 2026/2027 agenda items and design readiness status."
          action={
            <button
              type="button"
              onClick={() => navigate("/calendar")}
              className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#0A0A0A] hover:underline"
            >
              Full Calendar <ArrowRight className="h-3.5 w-3.5" />
            </button>
          }
        />

        {isLoading ? (
          <div className="h-44 animate-pulse rounded-lg border border-[#E0E0E0] bg-[#F2F2F2]" />
        ) : !data?.upcomingEvents.length ? (
          <div className="ds-panel p-6 text-[13px] text-[#525252]">
            No upcoming events found in the active academic calendar.
          </div>
        ) : (
          <div className="ds-panel overflow-hidden">
            <div className="overflow-x-auto">
              <table className="ds-table">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Event Name</th>
                    <th>Category</th>
                    <th>Schedule</th>
                    <th className="w-48">Design Readiness</th>
                  </tr>
                </thead>
                <tbody>
                  {data.upcomingEvents.map((ev) => (
                    <tr
                      key={ev.id}
                      onClick={() => navigate(`/events/${ev.slug}`)}
                      className="cursor-pointer"
                    >
                      <td>
                        <span className="ds-code">{ev.code}</span>
                      </td>
                      <td className="font-semibold text-[#0A0A0A]">{ev.title}</td>
                      <td>
                        <span className="rounded border border-[#E0E0E0] bg-[#FAFAFA] px-2 py-0.5 text-[11.5px] font-medium text-[#404040]">
                          {ev.categoryName}
                        </span>
                      </td>
                      <td className="font-mono text-[12px] text-[#525252] whitespace-nowrap">
                        {formatWibRange(ev.startDate, ev.endDate)}
                      </td>
                      <td>
                        <div className="flex items-center justify-between text-[11.5px] font-medium text-[#525252]">
                          <span className="font-mono">
                            {ev.doneTasks}/{ev.totalTasks} done
                          </span>
                          <span className="font-mono font-semibold text-[#0A0A0A]">
                            {ev.progressPct}%
                          </span>
                        </div>
                        <div className="ds-progress-track mt-1">
                          <div
                            className="ds-progress-fill"
                            style={{ width: `${ev.progressPct}%` }}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* 6. Featured Templates */}
      <section className="space-y-3">
        <SectionHeader
          title="Featured Templates"
          description="Official designs most recommended by the SMP Negeri 1 Dawe Publication Team."
          action={
            <button
              type="button"
              onClick={() => navigate("/templates?sort=featured")}
              className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#0A0A0A] hover:underline"
            >
              All Templates <ArrowRight className="h-3.5 w-3.5" />
            </button>
          }
        />

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {(data?.featuredTemplates ?? []).map((item) => (
            <TemplateCard
              key={item.id}
              item={item}
              onToggleFavorite={(id) => favMutation.mutate(id)}
            />
          ))}
        </div>
      </section>

      {/* 7. Popular Templates */}
      {data?.popularTemplates.length ? (
        <section className="space-y-3">
          <SectionHeader
            title="Most Used by Teachers"
            description="Most popular templates based on direct Canva open counts."
            action={
              <button
                type="button"
                onClick={() => navigate("/templates?sort=popular")}
                className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#0A0A0A] hover:underline"
              >
                Sort by Popularity <ArrowRight className="h-3.5 w-3.5" />
              </button>
            }
          />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {data.popularTemplates.slice(0, 4).map((item) => (
              <TemplateCard
                key={item.id}
                item={item}
                onToggleFavorite={(id) => favMutation.mutate(id)}
              />
            ))}
          </div>
        </section>
      ) : null}

      {/* 8. 15 Categories Directory Index */}
      <section className="space-y-3">
        <SectionHeader
          title="15 School Categories Directory"
          description="Structured taxonomy covering Academics, School Events, OSIS, National Days, and Adiwiyata."
        />
        <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
          {(data?.categories ?? []).map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => navigate(`/templates?category=${encodeURIComponent(cat.slug)}`)}
              className="ds-card-hover flex flex-col justify-between p-3.5 text-left"
            >
              <div>
                <span className="font-mono text-[11px] font-medium text-[#737373]">
                  CAT-{cat.codeNum}
                </span>
                <h3 className="mt-0.5 text-[13px] font-semibold text-[#0A0A0A]">{cat.name}</h3>
              </div>
              <p className="mt-2 font-mono text-[11.5px] font-medium text-[#525252]">
                {cat.templateCount} {cat.templateCount === 1 ? "template" : "templates"}
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* 9. Color Token Spec Registry (Monochrome Chips) */}
      <section className="space-y-3">
        <SectionHeader
          title="Visual Theme Registry"
          description="Standard theme tokens per event type. Open Brand Kit for print and digital hex codes."
          action={
            <button
              type="button"
              onClick={() => navigate("/brand-kit")}
              className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#0A0A0A] hover:underline"
            >
              <Palette className="h-3.5 w-3.5" /> Open Brand Kit
            </button>
          }
        />
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {(data?.themes ?? []).map((th) => (
            <button
              key={th.id}
              type="button"
              onClick={() => navigate(`/templates?theme=${encodeURIComponent(th.slug)}`)}
              className="ds-card-hover flex flex-col justify-between p-3.5 text-left"
            >
              <div className="min-w-0">
                <p className="truncate text-[13px] font-semibold text-[#0A0A0A]">{th.name}</p>
                <p className="mt-0.5 truncate text-[11.5px] text-[#525252]">{th.usageHint}</p>
              </div>
              <div className="mt-2.5 flex items-center justify-between border-t border-[#EDEDED] pt-2 font-mono text-[11px] text-[#737373]">
                <span>{th.primaryHex}</span>
                <span>→</span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 10. Recent Templates */}
      {data?.recentTemplates.length ? (
        <section className="space-y-3">
          <SectionHeader title="Recently Added" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {data.recentTemplates.slice(0, 4).map((item) => (
              <TemplateCard
                key={item.id}
                item={item}
                onToggleFavorite={(id) => favMutation.mutate(id)}
              />
            ))}
          </div>
        </section>
      ) : null}

      {/* Official Console Footer */}
      <footer className="ds-panel px-5 py-4 text-[13px] text-[#525252]">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <p className="font-semibold text-[#0A0A0A]">
              {brand?.appTitle ?? "SPENSADA HUB"} — {brand?.schoolName ?? "SMP Negeri 1 Dawe Kudus"}
            </p>
            <p className="mt-0.5 font-mono text-[11.5px] text-[#737373]">
              {brand?.tagline ?? "Design. Organize. Publish."} • {brand?.motto}
            </p>
          </div>
          <div className="flex flex-wrap gap-4 text-[12.5px] font-medium">
            <a
              href={brand?.instagramUrl || "https://www.instagram.com/smp1dawe/"}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-[#0A0A0A] hover:underline"
            >
              Instagram ({brand?.instagramHandle || "@smp1dawe"}) ↗
            </a>
            {brand?.websiteUrl ? (
              <a
                href={brand.websiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#404040] hover:text-[#0A0A0A] hover:underline"
              >
                School Website ↗
              </a>
            ) : null}
            <button
              type="button"
              onClick={() => navigate("/brand-kit")}
              className="text-[#404040] hover:text-[#0A0A0A] hover:underline"
            >
              Brand Guidelines
            </button>
            <button
              type="button"
              onClick={() => navigate("/guide")}
              className="text-[#404040] hover:text-[#0A0A0A] hover:underline"
            >
              Guide &amp; Template Request
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
