import { useQuery } from "@tanstack/react-query";
import { Download, ExternalLink, Printer } from "lucide-react";
import { formatWibRange } from "../../../shared/lib/wib";
import { apiRequest } from "../../lib/api";
import { useAppSession } from "../../lib/auth-context";

interface ReportsPayload {
  academicYear: { id: string; name: string } | null;
  generatedAtWib: string;
  monthlyBreakdown: Array<{
    month: number;
    name: string;
    eventCount: number;
    taskTotal: number;
    taskDone: number;
    pct: number;
  }>;
  eventRecap: Array<{
    id: string;
    code: string;
    title: string;
    startDate: string;
    endDate: string;
    categoryName: string;
    picName: string;
    totalTasks: number;
    doneTasks: number;
    overdueTasks: number;
    pct: number;
  }>;
  picRecap: Array<{
    userId: string;
    name: string;
    unit: string;
    totalTasks: number;
    doneTasks: number;
    activeTasks: number;
    overdueTasks: number;
  }>;
  portfolio: Array<{
    id: string;
    eventCode: string;
    eventTitle: string;
    taskTitle: string;
    formatName: string;
    picName: string;
    completedAt: string | null;
    submissionCanvaUrl: string | null;
    publishedUrl: string | null;
    printStatusNotes: string | null;
  }>;
}

export function AdminReportsPage() {
  const { selectedYearId, brand } = useAppSession();

  const { data, isLoading } = useQuery({
    queryKey: ["admin-reports", selectedYearId],
    queryFn: () =>
      apiRequest<ReportsPayload>(
        `/api/admin/reports?academicYearId=${encodeURIComponent(selectedYearId)}`,
      ),
    enabled: Boolean(selectedYearId),
  });

  if (isLoading || !data) {
    return <div className="h-96 animate-pulse rounded-3xl bg-slate-200/70" />;
  }

  return (
    <div className="space-y-8">
      {/* Screen Header */}
      <div className="no-print flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Laporan Publikasi &amp; Portofolio Resmi
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Rekap kinerja publikasi sekolah Tahun Ajaran {data.academicYear?.name} — siap cetak PDF
            atau unduh CSV.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <a
            href={`/api/admin/reports/export.csv?type=events&academicYearId=${encodeURIComponent(selectedYearId)}`}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" /> Export CSV Kegiatan
          </a>
          <a
            href={`/api/admin/reports/export.csv?type=tasks&academicYearId=${encodeURIComponent(selectedYearId)}`}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" /> Export CSV Tugas &amp; Portofolio
          </a>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#0F2942] px-4 text-xs font-bold text-white hover:bg-[#163A5F]"
          >
            <Printer className="h-4 w-4" /> Cetak Laporan Resmi (PDF)
          </button>
        </div>
      </div>

      {/* Print-Only Official School Letterhead */}
      <div className="print-only border-b-2 border-slate-900 pb-4 text-center">
        <p className="text-xs font-semibold uppercase tracking-widest">
          PEMERINTAH KABUPATEN KUDUS • DINAS PENDIDIKAN, KEPEMUDAAN DAN OLAHRAGA
        </p>
        <h2 className="mt-1 text-xl font-extrabold uppercase">
          {brand?.schoolName ?? "SMP NEGERI 1 DAWE KUDUS"}
        </h2>
        <p className="text-xs text-slate-700">
          {brand?.address ?? "Jl. Raya Kudus - Colo, Kec. Dawe, Kab. Kudus, Jawa Tengah"}
        </p>
        <p className="mt-2 text-sm font-bold uppercase">
          LAPORAN REKAPITULASI DESAIN &amp; PUBLIKASI SEKOLAH — TA {data.academicYear?.name}
        </p>
        <p className="text-xs text-slate-600">Dicetak pada: {data.generatedAtWib}</p>
      </div>

      {/* 1. Event Recap */}
      <section className="print-surface print-break-inside-avoid rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs">
        <h2 className="text-lg font-extrabold text-slate-900">
          1. Rekapitulasi Publikasi per Kegiatan ({data.eventRecap.length} Kegiatan)
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600 uppercase">
              <tr>
                <th className="px-3 py-2.5">Kode</th>
                <th className="px-3 py-2.5">Nama Kegiatan</th>
                <th className="px-3 py-2.5">Tanggal</th>
                <th className="px-3 py-2.5">PIC Utama</th>
                <th className="px-3 py-2.5">Progres</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.eventRecap.map((ev) => (
                <tr key={ev.id}>
                  <td className="px-3 py-2.5 font-mono text-xs">{ev.code}</td>
                  <td className="px-3 py-2.5 font-bold text-slate-900">{ev.title}</td>
                  <td className="px-3 py-2.5 text-xs text-slate-600">
                    {formatWibRange(ev.startDate, ev.endDate)}
                  </td>
                  <td className="px-3 py-2.5 text-xs">{ev.picName}</td>
                  <td className="px-3 py-2.5 text-xs font-bold">
                    {ev.doneTasks}/{ev.totalTasks} ({ev.pct}%)
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 2. PIC Workload Recap */}
      <section className="print-surface print-break-inside-avoid rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs">
        <h2 className="text-lg font-extrabold text-slate-900">
          2. Rekap Beban Kerja &amp; Kinerja PIC Desain
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600 uppercase">
              <tr>
                <th className="px-3 py-2.5">Nama Guru / Staf</th>
                <th className="px-3 py-2.5">Unit / Mapel</th>
                <th className="px-3 py-2.5">Total Tugas</th>
                <th className="px-3 py-2.5">Selesai</th>
                <th className="px-3 py-2.5">Aktif</th>
                <th className="px-3 py-2.5">Terlambat</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.picRecap.map((p) => (
                <tr key={p.userId}>
                  <td className="px-3 py-2.5 font-bold">{p.name}</td>
                  <td className="px-3 py-2.5 text-xs text-slate-600">{p.unit}</td>
                  <td className="px-3 py-2.5">{p.totalTasks}</td>
                  <td className="px-3 py-2.5 font-semibold text-emerald-700">{p.doneTasks}</td>
                  <td className="px-3 py-2.5">{p.activeTasks}</td>
                  <td className="px-3 py-2.5 font-semibold text-rose-700">{p.overdueTasks}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 3. Annual Publication Portfolio */}
      <section className="print-surface rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs">
        <h2 className="text-lg font-extrabold text-slate-900">
          3. Portofolio Publikasi Selesai &amp; Tayang ({data.portfolio.length})
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600 uppercase">
              <tr>
                <th className="px-3 py-2.5">Kegiatan</th>
                <th className="px-3 py-2.5">Desain</th>
                <th className="px-3 py-2.5">PIC</th>
                <th className="px-3 py-2.5">Status Cetak / Tayang</th>
                <th className="no-print px-3 py-2.5 text-right">Tautan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.portfolio.map((item) => (
                <tr key={item.id}>
                  <td className="px-3 py-2.5 text-xs font-semibold text-slate-700">
                    {item.eventCode} — {item.eventTitle}
                  </td>
                  <td className="px-3 py-2.5 font-bold text-slate-900">{item.taskTitle}</td>
                  <td className="px-3 py-2.5 text-xs">{item.picName}</td>
                  <td className="px-3 py-2.5 text-xs text-slate-600">
                    {item.printStatusNotes || "Selesai di Canva"}
                  </td>
                  <td className="no-print px-3 py-2.5 text-right">
                    <div className="inline-flex gap-2">
                      {item.publishedUrl ? (
                        <a
                          href={item.publishedUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-bold text-[#1D4ED8] hover:underline"
                        >
                          <ExternalLink className="h-3.5 w-3.5" /> Tayang
                        </a>
                      ) : null}
                      {item.submissionCanvaUrl ? (
                        <a
                          href={item.submissionCanvaUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-bold text-slate-700 hover:underline"
                        >
                          Canva
                        </a>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Print-only Signature Block */}
      <div className="print-only mt-10 grid grid-cols-2 gap-12 pt-6 text-center text-sm">
        <div>
          <p>Mengetahui,</p>
          <p className="font-bold">Kepala {brand?.schoolName ?? "SMP Negeri 1 Dawe Kudus"}</p>
          <div className="h-20" />
          <p className="font-bold underline">...........................................</p>
          <p className="text-xs">NIP. ...........................................</p>
        </div>
        <div>
          <p>Kudus, ........................... 2026</p>
          <p className="font-bold">Koordinator Tim Publikasi Sekolah</p>
          <div className="h-20" />
          <p className="font-bold underline">...........................................</p>
          <p className="text-xs">NIP. ...........................................</p>
        </div>
      </div>
    </div>
  );
}
