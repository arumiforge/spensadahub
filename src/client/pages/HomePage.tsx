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
      toast("info", res.isFavorited ? "Disimpan ke Favorit Saya" : "Dihapus dari Favorit");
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
        title="Pusat Desain & Publikasi Sekolah"
        description={`Katalog resmi template Canva, spesifikasi identitas visual, dan kontrol agenda publikasi ${brand?.schoolName ?? "SMP Negeri 1 Dawe Kudus"}.`}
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
              Jelajahi Katalog <ArrowRight className="h-3.5 w-3.5" />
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
              placeholder="Cari template, kegiatan, kode TPL-DAWE, atau kebutuhan desain..."
              className="ds-input min-h-[40px] pl-9"
            />
          </div>
          <button type="submit" className="ds-btn-primary min-h-[40px] shrink-0 px-5">
            Cari Resource
          </button>
        </form>

        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[12px]">
          <span className="font-mono text-[11px] font-medium text-[#737373] uppercase">
            Populer:
          </span>
          {[
            "MPLS",
            "Hari Guru",
            "Class Meeting",
            "Banner",
            "Instagram",
            "Sertifikat",
            "Kelulusan",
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
                Halo <strong className="text-[#0A0A0A]">{user?.name}</strong>, Anda memiliki{" "}
                <strong className="font-mono text-[#0A0A0A]">
                  {data.myActiveTaskCount} tugas desain
                </strong>{" "}
                aktif sebagai PIC.
              </span>
            </div>
            <button
              type="button"
              onClick={() => navigate("/my-tasks")}
              className="ds-btn-secondary min-h-[30px] px-3 text-[12px]"
            >
              Buka Tugas Saya <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : null}
      </section>

      {/* 3. Connected Metric Strip */}
      <MetricStrip
        columns={4}
        items={[
          {
            label: "Kategori Standar",
            value: data?.categories.length ?? 15,
            sublabel: "Taksonomi publikasi resmi",
            onClick: () => navigate("/templates"),
          },
          {
            label: "Preset Format",
            value: data?.quickFormats.length ?? 10,
            sublabel: "Ukuran siap cetak & digital",
            onClick: () => navigate("/templates"),
          },
          {
            label: "Agenda Terdekat",
            value: data?.upcomingEvents.length ?? 0,
            sublabel: "Kalender aktif TA 2026/2027",
            onClick: () => navigate("/calendar"),
          },
          {
            label: "Tugas PIC Aktif",
            value: data?.myActiveTaskCount ?? 0,
            sublabel: "Daftar penugasan akun Anda",
            badge: (data?.myActiveTaskCount ?? 0) > 0 ? "AKTIF" : undefined,
            onClick: () => navigate("/my-tasks"),
          },
        ]}
      />

      {/* 4. Quick Format Matrix */}
      <section className="space-y-3">
        <SectionHeader
          title="Apa yang ingin Anda buat?"
          description="Pilih preset format resmi agar ukuran dan proporsi kanvas Canva langsung tepat."
          action={
            <button
              type="button"
              onClick={() => navigate("/templates")}
              className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#0A0A0A] hover:underline"
            >
              Semua Format <ArrowRight className="h-3.5 w-3.5" />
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
          title="Kegiatan Sekolah Terdekat"
          description="Agenda terdekat Tahun Ajaran 2026/2027 beserta status kesiapan desain."
          action={
            <button
              type="button"
              onClick={() => navigate("/calendar")}
              className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#0A0A0A] hover:underline"
            >
              Kalender Penuh <ArrowRight className="h-3.5 w-3.5" />
            </button>
          }
        />

        {isLoading ? (
          <div className="h-44 animate-pulse rounded-lg border border-[#E0E0E0] bg-[#F2F2F2]" />
        ) : !data?.upcomingEvents.length ? (
          <div className="ds-panel p-6 text-[13px] text-[#525252]">
            Belum ada kegiatan terdekat dalam kalender aktif.
          </div>
        ) : (
          <div className="ds-panel overflow-hidden">
            <div className="overflow-x-auto">
              <table className="ds-table">
                <thead>
                  <tr>
                    <th>Kode</th>
                    <th>Nama Kegiatan</th>
                    <th>Kategori</th>
                    <th>Jadwal Pelaksanaan</th>
                    <th className="w-48">Kesiapan Desain</th>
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
                            {ev.doneTasks}/{ev.totalTasks} selesai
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
          title="Template Pilihan"
          description="Desain resmi paling direkomendasikan oleh Tim Publikasi SMP Negeri 1 Dawe."
          action={
            <button
              type="button"
              onClick={() => navigate("/templates?sort=featured")}
              className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#0A0A0A] hover:underline"
            >
              Semua Template <ArrowRight className="h-3.5 w-3.5" />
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
            title="Sering Digunakan Guru"
            description="Template terpopuler berdasarkan jumlah pembukaan langsung di Canva."
            action={
              <button
                type="button"
                onClick={() => navigate("/templates?sort=popular")}
                className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#0A0A0A] hover:underline"
              >
                Urutkan Terpopuler <ArrowRight className="h-3.5 w-3.5" />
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
          title="Direktori 15 Kategori Sekolah"
          description="Pengelompokan terstruktur mulai dari Akademik, Kegiatan Sekolah, OSIS, Hari Nasional, hingga Adiwiyata."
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
                {cat.templateCount} template
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* 9. Color Token Spec Registry (Monochrome Chips) */}
      <section className="space-y-3">
        <SectionHeader
          title="Registri Tema Identitas"
          description="Standar token tema per kegiatan. Buka Brand Kit untuk detail kode warna cetak & digital."
          action={
            <button
              type="button"
              onClick={() => navigate("/brand-kit")}
              className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#0A0A0A] hover:underline"
            >
              <Palette className="h-3.5 w-3.5" /> Buka Brand Kit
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
          <SectionHeader title="Baru Ditambahkan" />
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
                Website Sekolah ↗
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
              Panduan &amp; Request Template
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
