import { useMutation, useQuery } from "@tanstack/react-query";
import { PlusCircle, Send } from "lucide-react";
import { useState } from "react";
import { formatWibDate } from "../../shared/lib/wib";
import { Callout, PageHeader, SectionHeader } from "../components/ui/ConsolePrimitives";
import { RequestStatusBadge } from "../components/ui/StatusBadge";
import { useToast } from "../components/ui/ToastProvider";
import { apiRequest, queryClient } from "../lib/api";
import { useAppSession } from "../lib/auth-context";
import { useRouter } from "../lib/router";

interface TemplateRequestItem {
  id: string;
  code: string;
  title: string;
  eventName: string;
  categoryName: string | null;
  formatName: string | null;
  neededByDate: string | null;
  description: string;
  status: string;
  adminNotes: string;
  fulfilledTemplateCode: string | null;
  fulfilledTemplateTitle: string | null;
  fulfilledTemplateSlug: string | null;
  createdAt: string;
}

const GUIDE_STEPS = [
  "Cari kegiatan atau format desain melalui Ringkasan atau Katalog Template.",
  "Pilih template yang paling sesuai dengan jenis acara dan spesifikasi ukuran.",
  "Periksa detail spesifikasi dimensi, orientasi, serta panduan cetak/ekspor.",
  "Klik tombol utama EDIT DI CANVA.",
  "Halaman template Canva akan terbuka otomatis di tab atau aplikasi baru.",
  "Buat salinan template (Use Template / Make a Copy) sebelum mengedit.",
  "Ubah teks judul, tanggal, lokasi, atau foto kegiatan sesuai kebutuhan.",
  "Periksa ulang ejaan nama sekolah, tanggal, dan penomoran sebelum ekspor.",
  "Export atau cetak langsung dari Canva, lalu laporkan tautan hasil di Tugas Saya jika Anda PIC.",
];

export function GuideAndRequestPage() {
  const { taxonomies } = useAppSession();
  const { searchParams, navigate } = useRouter();
  const { toast } = useToast();

  const [title, setTitle] = useState(() => searchParams.get("requestTitle") ?? "");
  const [eventName, setEventName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [formatId, setFormatId] = useState("");
  const [neededByDate, setNeededByDate] = useState("");
  const [description, setDescription] = useState("");

  const { data: myRequests } = useQuery({
    queryKey: ["my-template-requests"],
    queryFn: () => apiRequest<TemplateRequestItem[]>("/api/requests?mine=1"),
  });

  const submitMutation = useMutation({
    mutationFn: () =>
      apiRequest("/api/requests", {
        method: "POST",
        body: JSON.stringify({
          title,
          eventName,
          categoryId: categoryId || null,
          formatId: formatId || null,
          neededByDate: neededByDate || null,
          description,
        }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-template-requests"] });
      setTitle("");
      setEventName("");
      setDescription("");
      setNeededByDate("");
      toast("success", "Request template dikirim ke antrean Tim Publikasi.");
    },
    onError: (err: Error) => toast("error", "Gagal mengirim request", err.message),
  });

  const parentCats = (taxonomies?.categories ?? []).filter((c) => !c.parentId);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="DOCUMENTATION / SOP & REQUESTS"
        title="Panduan Penggunaan & Request Template"
        description="SPENSADA HUB adalah pusat manajemen dan penemuan desain. Seluruh penyuntingan grafis tetap dilakukan di Canva."
      />

      {/* 9-Step SOP */}
      <section className="ds-panel space-y-4 p-5">
        <SectionHeader
          title="Alur Kerja Resmi (9 Langkah)"
          description="Ikuti urutan berikut agar template master sekolah selalu terlindungi."
        />

        <div className="grid gap-3 sm:grid-cols-3">
          {GUIDE_STEPS.map((step, idx) => (
            <div
              key={step}
              className="flex items-start gap-3 rounded-md border border-[#E5E5E5] bg-[#FAFAFA] p-3.5"
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-[#0A0A0A] font-mono text-[11px] font-semibold text-white">
                {String(idx + 1).padStart(2, "0")}
              </span>
              <p className="text-[13px] leading-snug font-medium text-[#262626]">{step}</p>
            </div>
          ))}
        </div>

        <Callout title="Aturan Penting">
          Jangan mengubah elemen identitas resmi SMP Negeri 1 Dawe (logo, proporsi, tagline) tanpa
          persetujuan Admin Publikasi.
        </Callout>
      </section>

      {/* Ajukan Request Template Baru */}
      <section id="request" className="grid gap-6 lg:grid-cols-12">
        <div className="ds-panel p-5 lg:col-span-6">
          <div className="flex items-center gap-2 border-b border-[#EDEDED] pb-3">
            <PlusCircle className="h-4 w-4 text-[#0A0A0A]" />
            <h2 className="text-[15px] font-semibold text-[#0A0A0A]">
              Ajukan Request Template Baru
            </h2>
          </div>
          <p className="mt-2 text-[13px] text-[#525252]">
            Desain yang dibutuhkan belum tersedia di katalog? Kirim permintaan terstruktur ke Admin
            agar tercatat rapi dalam antrean kerja.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitMutation.mutate();
            }}
            className="mt-4 space-y-3.5"
          >
            <div>
              <label className="ds-label">Judul Kebutuhan Template</label>
              <input
                type="text"
                required
                placeholder="Contoh: Poster Pameran Karya P5 Kelas 8"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="ds-input"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="ds-label">Nama Kegiatan</label>
                <input
                  type="text"
                  placeholder="Mis. Gelar Karya Kokurikuler"
                  value={eventName}
                  onChange={(e) => setEventName(e.target.value)}
                  className="ds-input"
                />
              </div>
              <div>
                <label className="ds-label">Dibutuhkan Tanggal</label>
                <input
                  type="date"
                  value={neededByDate}
                  onChange={(e) => setNeededByDate(e.target.value)}
                  className="ds-input"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="ds-label">Kategori</label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="ds-select"
                >
                  <option value="">-- Pilih Kategori --</option>
                  {parentCats.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="ds-label">Format Desain</label>
                <select
                  value={formatId}
                  onChange={(e) => setFormatId(e.target.value)}
                  className="ds-select"
                >
                  <option value="">-- Pilih Format --</option>
                  {(taxonomies?.formats ?? []).map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="ds-label">Rincian Konten / Ukuran Khusus</label>
              <textarea
                rows={3}
                required
                placeholder="Jelaskan teks yang perlu dimuat, nuansa warna, atau catatan khusus..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="ds-textarea"
              />
            </div>

            <button
              type="submit"
              disabled={submitMutation.isPending}
              className="ds-btn-primary min-h-[40px] w-full"
            >
              <Send className="h-3.5 w-3.5" />
              {submitMutation.isPending ? "Mengirim..." : "Kirim Request ke Admin"}
            </button>
          </form>
        </div>

        <div className="ds-panel p-5 lg:col-span-6">
          <div className="border-b border-[#EDEDED] pb-3">
            <h2 className="text-[15px] font-semibold text-[#0A0A0A]">Riwayat Pengajuan Saya</h2>
          </div>
          <div className="mt-4 space-y-2.5">
            {!myRequests?.length ? (
              <p className="rounded border border-dashed border-[#D4D4D4] bg-[#FAFAFA] p-6 text-center text-[13px] text-[#737373]">
                Belum ada pengajuan template baru.
              </p>
            ) : (
              myRequests.map((req) => (
                <div
                  key={req.id}
                  className="space-y-1.5 rounded-md border border-[#E0E0E0] bg-[#FAFAFA] p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="ds-code">{req.code}</span>
                    <RequestStatusBadge status={req.status} />
                  </div>
                  <h3 className="text-[13.5px] font-semibold text-[#0A0A0A]">{req.title}</h3>
                  <p className="text-[12.5px] text-[#525252]">{req.description}</p>
                  {req.adminNotes ? (
                    <p className="rounded border border-[#E0E0E0] bg-white px-2.5 py-1.5 text-[12px] text-[#262626]">
                      <strong className="text-[#0A0A0A]">Catatan Admin:</strong> {req.adminNotes}
                    </p>
                  ) : null}
                  {req.fulfilledTemplateSlug ? (
                    <button
                      type="button"
                      onClick={() => navigate(`/templates/${req.fulfilledTemplateSlug}`)}
                      className="text-[12px] font-semibold text-[#0A0A0A] underline"
                    >
                      Buka Template Hasil: {req.fulfilledTemplateCode} —{" "}
                      {req.fulfilledTemplateTitle}
                    </button>
                  ) : null}
                  <p className="font-mono text-[11px] text-[#737373]">
                    Diajukan {formatWibDate(req.createdAt, "short")}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
