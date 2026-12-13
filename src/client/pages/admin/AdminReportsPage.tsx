import { useQuery } from "@tanstack/react-query";
import { Download, ExternalLink, Printer } from "lucide-react";
import { formatWibRange } from "../../../shared/lib/wib";
import { PageHeader } from "../../components/ui/ConsolePrimitives";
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
    return <div className="h-96 animate-pulse rounded-lg border border-[#E0E0E0] bg-[#F2F2F2]" />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="REPORTS / PORTFOLIO"
        title="Laporan Publikasi & Portofolio Resmi"
        description={`Rekap kinerja publikasi sekolah Tahun Ajaran ${data.academicYear?.name ?? ""} — siap cetak PDF atau unduh CSV.`}
        actions={
          <>
            <a
              href={`/api/admin/reports/export.csv?type=events&academicYearId=${encodeURIComponent(selectedYearId)}`}
              className="ds-btn-secondary"
            >
              <Download className="h-3.5 w-3.5" /> Export CSV Kegiatan
            </a>
            <a
              href={`/api/admin/reports/export.csv?type=tasks&academicYearId=${encodeURIComponent(selectedYearId)}`}
              className="ds-btn-secondary"
            >
              <Download className="h-3.5 w-3.5" /> Export CSV Tugas &amp; Portofolio
            </a>
            <button type="button" onClick={() => window.print()} className="ds-btn-primary">
              <Printer className="h-3.5 w-3.5" /> Cetak Laporan Resmi (PDF)
            </button>
          </>
        }
      />

      {/* Print-Only Official School Letterhead */}
      <div className="print-only border-b-2 border-[#0A0A0A] pb-4 text-center">
        <p className="text-xs font-semibold tracking-widest uppercase">
          PEMERINTAH KABUPATEN KUDUS • DINAS PENDIDIKAN, KEPEMUDAAN DAN OLAHRAGA
        </p>
        <h2 className="mt-1 text-xl font-bold uppercase">
          {brand?.schoolName ?? "SMP NEGERI 1 DAWE KUDUS"}
        </h2>
        <p className="text-xs text-[#404040]">
          {brand?.address ?? "Jl. Raya Kudus - Colo, Kec. Dawe, Kab. Kudus, Jawa Tengah"}
        </p>
        <p className="mt-2 text-sm font-bold uppercase">
          LAPORAN REKAPITULASI DESAIN &amp; PUBLIKASI SEKOLAH — TA {data.academicYear?.name}
        </p>
        <p className="text-xs text-[#525252]">Dicetak pada: {data.generatedAtWib}</p>
      </div>

      {/* 1. Event Recap */}
      <section className="print-surface print-break-inside-avoid ds-panel overflow-hidden">
        <div className="border-b border-[#E5E5E5] px-5 py-3.5">
          <h2 className="text-[15px] font-semibold text-[#0A0A0A]">
            1. Rekapitulasi Publikasi per Kegiatan ({data.eventRecap.length} Kegiatan)
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="ds-table">
            <thead>
              <tr>
                <th>Kode</th>
                <th>Nama Kegiatan</th>
                <th>Tanggal</th>
                <th>PIC Utama</th>
                <th>Progres</th>
              </tr>
            </thead>
            <tbody>
              {data.eventRecap.map((ev) => (
                <tr key={ev.id}>
                  <td>
                    <span className="ds-code">{ev.code}</span>
                  </td>
                  <td className="font-semibold text-[#0A0A0A]">{ev.title}</td>
                  <td className="font-mono text-[12px] text-[#525252]">
                    {formatWibRange(ev.startDate, ev.endDate)}
                  </td>
                  <td className="text-[13px] text-[#404040]">{ev.picName}</td>
                  <td className="font-mono text-[12px] font-semibold text-[#0A0A0A]">
                    {ev.doneTasks}/{ev.totalTasks} ({ev.pct}%)
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 2. PIC Workload Recap */}
      <section className="print-surface print-break-inside-avoid ds-panel overflow-hidden">
        <div className="border-b border-[#E5E5E5] px-5 py-3.5">
          <h2 className="text-[15px] font-semibold text-[#0A0A0A]">
            2. Rekap Beban Kerja &amp; Kinerja PIC Desain
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="ds-table">
            <thead>
              <tr>
                <th>Nama Guru / Staf</th>
                <th>Unit / Mapel</th>
                <th>Total Tugas</th>
                <th>Selesai</th>
                <th>Aktif</th>
                <th>Terlambat</th>
              </tr>
            </thead>
            <tbody>
              {data.picRecap.map((p) => (
                <tr key={p.userId}>
                  <td className="font-semibold text-[#0A0A0A]">{p.name}</td>
                  <td className="text-[12.5px] text-[#525252]">{p.unit}</td>
                  <td className="font-mono tabular-nums">{p.totalTasks}</td>
                  <td className="font-mono font-semibold text-[#0A0A0A] tabular-nums">
                    {p.doneTasks}
                  </td>
                  <td className="font-mono text-[#525252] tabular-nums">{p.activeTasks}</td>
                  <td className="font-mono tabular-nums">
                    {p.overdueTasks > 0 ? (
                      <span className="rounded bg-[#0A0A0A] px-2 py-0.5 text-[11px] font-semibold text-white">
                        {p.overdueTasks}
                      </span>
                    ) : (
                      <span className="text-[#A3A3A3]">0</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 3. Annual Publication Portfolio */}
      <section className="print-surface ds-panel overflow-hidden">
        <div className="border-b border-[#E5E5E5] px-5 py-3.5">
          <h2 className="text-[15px] font-semibold text-[#0A0A0A]">
            3. Portofolio Publikasi Selesai &amp; Tayang ({data.portfolio.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="ds-table">
            <thead>
              <tr>
                <th>Kegiatan</th>
                <th>Desain</th>
                <th>PIC</th>
                <th>Status Cetak / Tayang</th>
                <th className="no-print text-right">Tautan</th>
              </tr>
            </thead>
            <tbody>
              {data.portfolio.map((item) => (
                <tr key={item.id}>
                  <td className="text-[12.5px] font-medium text-[#404040]">
                    <span className="ds-code mr-1.5">{item.eventCode}</span>
                    {item.eventTitle}
                  </td>
                  <td className="font-semibold text-[#0A0A0A]">{item.taskTitle}</td>
                  <td className="text-[12.5px] text-[#404040]">{item.picName}</td>
                  <td className="text-[12.5px] text-[#525252]">
                    {item.printStatusNotes || "Selesai di Canva"}
                  </td>
                  <td className="no-print text-right">
                    <div className="inline-flex gap-1.5">
                      {item.publishedUrl ? (
                        <a
                          href={item.publishedUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ds-btn-secondary min-h-[28px] px-2.5 text-[12px]"
                        >
                          <ExternalLink className="h-3 w-3" /> Tayang
                        </a>
                      ) : null}
                      {item.submissionCanvaUrl ? (
                        <a
                          href={item.submissionCanvaUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ds-btn-secondary min-h-[28px] px-2.5 text-[12px]"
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
