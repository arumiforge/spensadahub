import { useMutation, useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Award,
  CalendarDays,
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
  Sparkles,
} from "lucide-react";
import { useState } from "react";
import { formatWibRange } from "../../shared/lib/wib";
import { TemplateCard, type TemplateCardItem } from "../components/catalog/TemplateCard";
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
    <div className="space-y-10">
      {/* 1 & 2. Branding Hero + Large Search ("Apa yang ingin kamu buat?") */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-200 bg-gradient-to-br from-[#0F2942] via-[#163A5F] to-[#1D4ED8] px-6 py-8 text-white shadow-sm sm:px-10 sm:py-11">
        <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-amber-400/15 blur-2xl" />
        <div className="relative max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs font-bold tracking-wide text-amber-300">
            <Sparkles className="h-3.5 w-3.5" />
            {brand?.appSubtitle ?? "Official Design & Publication Center"} —{" "}
            {brand?.shortName ?? "SPENSADA"}
          </div>

          <h1 className="mt-4 text-2xl font-extrabold leading-tight tracking-tight sm:text-4xl">
            Semua Kebutuhan Desain SMP 1 Dawe, Dalam Satu Tempat.
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-slate-200 sm:text-base">
            Temukan template resmi sekolah, lihat spesifikasi ukuran &amp; warna, lalu lanjutkan
            pengeditan langsung di Canva tanpa harus menunggu.
          </p>

          <form onSubmit={handleSearch} className="mt-6 flex flex-col gap-2.5 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Cari template, kegiatan, atau kebutuhan desain (mis. MPLS, Hari Guru, banner)..."
                className="min-h-[50px] w-full rounded-2xl border border-white/20 bg-white pr-4 pl-12 text-sm font-medium text-slate-900 shadow-lg placeholder:text-slate-400 focus:ring-2 focus:ring-amber-300 focus:outline-none sm:text-base"
              />
            </div>
            <button
              type="submit"
              className="min-h-[50px] shrink-0 rounded-2xl bg-amber-400 px-6 text-sm font-extrabold text-[#0F2942] shadow-md transition hover:bg-amber-300"
            >
              Cari Template
            </button>
          </form>

          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-slate-200">
            <span className="font-semibold text-slate-300">Populer:</span>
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
                className="rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 font-semibold hover:bg-white/20"
              >
                {term}
              </button>
            ))}
          </div>
        </div>

        {/* Active PIC Task Shortcut Banner */}
        {data && data.myActiveTaskCount > 0 ? (
          <div className="relative mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/20 bg-white/10 px-4 py-3 backdrop-blur-xs">
            <div className="flex items-center gap-2.5 text-sm">
              <CheckSquare className="h-5 w-5 text-amber-300" />
              <span>
                Halo <strong>{user?.name}</strong>, Anda memiliki{" "}
                <strong className="text-amber-300">{data.myActiveTaskCount} tugas desain</strong>{" "}
                aktif sebagai PIC.
              </span>
            </div>
            <button
              type="button"
              onClick={() => navigate("/my-tasks")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-[#0F2942] hover:bg-slate-100"
            >
              Buka Tugas Saya <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : null}
      </section>

      {/* 3. Quick Actions — "Apa yang ingin kamu buat?" */}
      <section>
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-xl font-extrabold text-slate-900">Apa yang ingin kamu buat?</h2>
            <p className="text-sm text-slate-600">
              Pilih format langsung tanpa perlu pusing memikirkan ukuran desain.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate("/templates")}
            className="inline-flex items-center gap-1 text-sm font-bold text-[#1D4ED8] hover:underline"
          >
            Semua Format <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5 lg:grid-cols-10">
          {(data?.quickFormats ?? []).map((fmt) => {
            const Icon = FORMAT_ICONS[fmt.icon] ?? LayoutTemplate;
            return (
              <button
                key={fmt.id}
                type="button"
                onClick={() => navigate(`/templates?format=${encodeURIComponent(fmt.slug)}`)}
                className="group flex min-h-[96px] flex-col items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white p-3 text-center transition hover:-translate-y-0.5 hover:border-[#0F2942]/30 hover:shadow-sm"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-[#0F2942] transition group-hover:bg-[#0F2942] group-hover:text-white">
                  <Icon className="h-5 w-5" />
                </div>
                <span className="text-xs font-bold text-slate-800">{fmt.name}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4. Upcoming Events */}
      <section>
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-xl font-extrabold text-slate-900">Kegiatan Sekolah Terdekat</h2>
            <p className="text-sm text-slate-600">
              Agenda terdekat Tahun Ajaran 2026/2027 beserta status kesiapan desainnya.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate("/calendar")}
            className="inline-flex items-center gap-1 text-sm font-bold text-[#1D4ED8] hover:underline"
          >
            Lihat Kalender Penuh <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {isLoading ? (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-36 animate-pulse rounded-2xl bg-slate-200/70" />
            ))}
          </div>
        ) : !data?.upcomingEvents.length ? (
          <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
            Belum ada kegiatan terdekat dalam kalender aktif.
          </div>
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.upcomingEvents.map((ev) => (
              <button
                key={ev.id}
                type="button"
                onClick={() => navigate(`/events/${ev.slug}`)}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 text-left transition hover:border-slate-300 hover:shadow-sm"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-800">
                      {ev.categoryName}
                    </span>
                    <span className="font-mono text-xs font-semibold text-slate-500">
                      {ev.code}
                    </span>
                  </div>
                  <h3 className="mt-2.5 text-base font-bold text-slate-900">{ev.title}</h3>
                  <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                    <CalendarDays className="h-3.5 w-3.5 text-[#0F2942]" />
                    {formatWibRange(ev.startDate, ev.endDate)}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
                    <span>
                      {ev.doneTasks} / {ev.totalTasks} desain selesai
                    </span>
                    <span>{ev.progressPct}%</span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-[#0F2942] transition-all"
                      style={{ width: `${ev.progressPct}%` }}
                    />
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* 5. Featured Templates ("Template Pilihan") */}
      <section>
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-xl font-extrabold text-slate-900">Template Pilihan</h2>
            <p className="text-sm text-slate-600">
              Desain resmi paling direkomendasikan oleh Tim Publikasi SMP Negeri 1 Dawe.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate("/templates?sort=featured")}
            className="inline-flex items-center gap-1 text-sm font-bold text-[#1D4ED8] hover:underline"
          >
            Lihat Semua Template <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {(data?.featuredTemplates ?? []).map((item) => (
            <TemplateCard
              key={item.id}
              item={item}
              onToggleFavorite={(id) => favMutation.mutate(id)}
            />
          ))}
        </div>
      </section>

      {/* 6. Popular Templates */}
      {data?.popularTemplates.length ? (
        <section>
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-xl font-extrabold text-slate-900">Sering Digunakan Guru</h2>
              <p className="text-sm text-slate-600">
                Template terpopuler berdasarkan jumlah pembukaan langsung di Canva.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate("/templates?sort=popular")}
              className="inline-flex items-center gap-1 text-sm font-bold text-[#1D4ED8] hover:underline"
            >
              Urutkan Terpopuler <ArrowRight className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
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

      {/* 7. 15 Categories */}
      <section>
        <h2 className="text-xl font-extrabold text-slate-900">Jelajahi 15 Kategori Sekolah</h2>
        <p className="text-sm text-slate-600">
          Pengelompokan rapi mulai dari Akademik, Kegiatan Sekolah, OSIS, Hari Nasional, hingga
          Adiwiyata.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
          {(data?.categories ?? []).map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => navigate(`/templates?category=${encodeURIComponent(cat.slug)}`)}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 text-left transition hover:border-[#0F2942]/40 hover:shadow-xs"
            >
              <div>
                <span className="font-mono text-xs font-bold text-slate-400">{cat.codeNum}</span>
                <h3 className="mt-0.5 text-sm font-bold text-slate-900">{cat.name}</h3>
              </div>
              <p className="mt-2 text-xs font-semibold text-[#1D4ED8]">
                {cat.templateCount} template
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* 8. Flexible Color Themes */}
      <section>
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-xl font-extrabold text-slate-900">Tema Warna Fleksibel</h2>
            <p className="text-sm text-slate-600">
              Identitas SMP 1 Dawe tetap konsisten dengan pilihan nuansa warna sesuai acara.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate("/brand-kit")}
            className="inline-flex items-center gap-1 text-sm font-bold text-[#1D4ED8] hover:underline"
          >
            <Palette className="h-4 w-4" /> Buka Brand Kit
          </button>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {(data?.themes ?? []).map((th) => (
            <button
              key={th.id}
              type="button"
              onClick={() => navigate(`/templates?theme=${encodeURIComponent(th.slug)}`)}
              className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 text-left transition hover:border-slate-300 hover:shadow-xs"
            >
              <div className="flex shrink-0 -space-x-1.5">
                <span
                  className="h-7 w-7 rounded-full border-2 border-white shadow-xs"
                  style={{ backgroundColor: th.primaryHex }}
                />
                <span
                  className="h-7 w-7 rounded-full border-2 border-white shadow-xs"
                  style={{ backgroundColor: th.secondaryHex }}
                />
                <span
                  className="h-7 w-7 rounded-full border-2 border-white shadow-xs"
                  style={{ backgroundColor: th.accentHex }}
                />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-slate-900">{th.name}</p>
                <p className="truncate text-xs text-slate-500">{th.usageHint}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 9. Recent Templates */}
      {data?.recentTemplates.length ? (
        <section>
          <h2 className="text-xl font-extrabold text-slate-900">Baru Ditambahkan</h2>
          <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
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

      {/* 10. Official Footer */}
      <footer className="rounded-2xl border border-slate-200 bg-white px-6 py-5 text-sm text-slate-600">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="font-extrabold text-[#0F2942]">
              {brand?.appTitle ?? "SPENSADA HUB"} — {brand?.schoolName ?? "SMP Negeri 1 Dawe Kudus"}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {brand?.tagline ?? "Design. Organize. Publish."} • {brand?.motto}
            </p>
          </div>
          <div className="flex flex-wrap gap-3 text-xs font-semibold">
            <button
              type="button"
              onClick={() => navigate("/brand-kit")}
              className="text-slate-600 hover:text-[#0F2942]"
            >
              Brand Guidelines
            </button>
            <button
              type="button"
              onClick={() => navigate("/guide")}
              className="text-slate-600 hover:text-[#0F2942]"
            >
              Panduan &amp; Request Template
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
