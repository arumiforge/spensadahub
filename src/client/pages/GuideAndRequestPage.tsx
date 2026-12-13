import { useMutation, useQuery } from "@tanstack/react-query";
import { AlertTriangle, BookOpen, PlusCircle, Send } from "lucide-react";
import { useState } from "react";
import { formatWibDate } from "../../shared/lib/wib";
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
  "Cari kegiatan atau format desain melalui Beranda atau Katalog Template.",
  "Pilih template yang paling sesuai dengan jenis acara dan tema warna.",
  "Periksa detail spesifikasi ukuran, orientasi, serta panduan cetak/ekspor.",
  "Klik tombol utama EDIT DI CANVA berwarna biru navy.",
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
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs sm:p-8">
        <div className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-800">
          <BookOpen className="h-3.5 w-3.5" /> Panduan Penggunaan
        </div>
        <h1 className="mt-3 text-2xl font-extrabold text-slate-900 sm:text-3xl">
          Cara Menggunakan SPENSADA HUB
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          SPENSADA HUB adalah pusat manajemen dan penemuan desain. Seluruh penyuntingan grafis tetap
          dilakukan di Canva.
        </p>

        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          {GUIDE_STEPS.map((step, idx) => (
            <div
              key={step}
              className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#0F2942] text-xs font-extrabold text-white">
                {idx + 1}
              </span>
              <p className="text-sm font-medium text-slate-800">{step}</p>
            </div>
          ))}
        </div>

        <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
          <p>
            <strong>Aturan Penting:</strong> Jangan mengubah elemen identitas resmi SMP Negeri 1
            Dawe (logo, proporsi, tagline) tanpa persetujuan Admin Publikasi.
          </p>
        </div>
      </div>

      {/* Ajukan Request Template Baru */}
      <section id="request" className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs lg:col-span-6">
          <div className="flex items-center gap-2">
            <PlusCircle className="h-5 w-5 text-[#0F2942]" />
            <h2 className="text-xl font-extrabold text-slate-900">Ajukan Request Template Baru</h2>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Desain yang dibutuhkan belum tersedia di katalog? Kirim permintaan terstruktur ke Admin
            agar tidak tercecer di chat.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitMutation.mutate();
            }}
            className="mt-5 space-y-3.5"
          >
            <div>
              <label className="block text-xs font-bold text-slate-700">
                Judul Kebutuhan Template
              </label>
              <input
                type="text"
                required
                placeholder="Contoh: Poster Pameran Karya P5 Kelas 8"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold text-slate-700">Nama Kegiatan</label>
                <input
                  type="text"
                  placeholder="Mis. Gelar Karya Kokurikuler"
                  value={eventName}
                  onChange={(e) => setEventName(e.target.value)}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700">Dibutuhkan Tanggal</label>
                <input
                  type="date"
                  value={neededByDate}
                  onChange={(e) => setNeededByDate(e.target.value)}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold text-slate-700">Kategori</label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm"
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
                <label className="block text-xs font-bold text-slate-700">Format Desain</label>
                <select
                  value={formatId}
                  onChange={(e) => setFormatId(e.target.value)}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm"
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
              <label className="block text-xs font-bold text-slate-700">
                Rincian Konten / Ukuran Khusus
              </label>
              <textarea
                rows={3}
                required
                placeholder="Jelaskan teks yang perlu dimuat, nuansa warna, atau catatan khusus..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 p-3 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={submitMutation.isPending}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-5 text-sm font-bold text-white hover:bg-[#163A5F]"
            >
              <Send className="h-4 w-4" />
              {submitMutation.isPending ? "Mengirim..." : "Kirim Request ke Admin"}
            </button>
          </form>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs lg:col-span-6">
          <h2 className="text-xl font-extrabold text-slate-900">Riwayat Pengajuan Saya</h2>
          <div className="mt-4 space-y-3">
            {!myRequests?.length ? (
              <p className="rounded-2xl bg-slate-50 p-6 text-center text-sm text-slate-500">
                Belum ada pengajuan template baru.
              </p>
            ) : (
              myRequests.map((req) => (
                <div
                  key={req.id}
                  className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-slate-600">{req.code}</span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        req.status === "fulfilled"
                          ? "bg-emerald-100 text-emerald-800"
                          : req.status === "in_progress"
                            ? "bg-blue-100 text-blue-800"
                            : req.status === "declined"
                              ? "bg-rose-100 text-rose-800"
                              : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {req.status === "fulfilled"
                        ? "Sudah Tersedia"
                        : req.status === "in_progress"
                          ? "Sedang Dibuat"
                          : req.status === "declined"
                            ? "Ditolak"
                            : "Menunggu"}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900">{req.title}</h3>
                  <p className="text-xs text-slate-600">{req.description}</p>
                  {req.adminNotes ? (
                    <p className="rounded-lg bg-white px-2.5 py-1.5 text-xs text-slate-700 border border-slate-200">
                      <strong>Catatan Admin:</strong> {req.adminNotes}
                    </p>
                  ) : null}
                  {req.fulfilledTemplateSlug ? (
                    <button
                      type="button"
                      onClick={() => navigate(`/templates/${req.fulfilledTemplateSlug}`)}
                      className="text-xs font-bold text-[#1D4ED8] hover:underline"
                    >
                      Buka Template Hasil: {req.fulfilledTemplateCode} —{" "}
                      {req.fulfilledTemplateTitle}
                    </button>
                  ) : null}
                  <p className="text-[11px] text-slate-400">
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
