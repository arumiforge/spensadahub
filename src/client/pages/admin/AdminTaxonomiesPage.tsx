import { useMutation } from "@tanstack/react-query";
import { CheckCircle2, CopyPlus, FolderTree, Palette, Plus, Ruler } from "lucide-react";
import { useState } from "react";
import { Modal } from "../../components/ui/Modal";
import { useToast } from "../../components/ui/ToastProvider";
import { apiRequest, queryClient } from "../../lib/api";
import { useAppSession } from "../../lib/auth-context";

export function AdminTaxonomiesPage() {
  const { taxonomies, refreshAuth } = useAppSession();
  const { toast } = useToast();

  const [tab, setTab] = useState<"years" | "categories" | "themes" | "formats">("years");
  const [dupModalYearId, setDupModalYearId] = useState<string | null>(null);
  const [targetName, setTargetName] = useState("2027/2028");
  const [targetStart, setTargetStart] = useState("2027-07-01");
  const [targetEnd, setTargetEnd] = useState("2028-06-30");
  const [activateTarget, setActivateTarget] = useState(true);

  const [newCatOpen, setNewCatOpen] = useState(false);
  const [catName, setCatName] = useState("");
  const [catCode, setCatCode] = useState("16");
  const [catParentId, setCatParentId] = useState("");

  const [newThemeOpen, setNewThemeOpen] = useState(false);
  const [themeName, setThemeName] = useState("");
  const [primaryHex, setPrimaryHex] = useState("#0F2942");
  const [secondaryHex, setSecondaryHex] = useState("#1D4ED8");
  const [accentHex, setAccentHex] = useState("#F59E0B");
  const [usageHint, setUsageHint] = useState("");

  const [newFormatOpen, setNewFormatOpen] = useState(false);
  const [fmtName, setFmtName] = useState("");
  const [fmtMedia, setFmtMedia] = useState("Banner / Digital");
  const [fmtWidth, setFmtWidth] = useState("1080");
  const [fmtHeight, setFmtHeight] = useState("1080");
  const [fmtUnit, setFmtUnit] = useState<"px" | "cm" | "mm">("px");
  const [fmtOrient, setFmtOrient] = useState<"square" | "landscape" | "portrait">("square");
  const [fmtRatio, setFmtRatio] = useState("1:1");

  const reloadTaxonomies = async () => {
    await queryClient.invalidateQueries({ queryKey: ["taxonomies"] });
    await refreshAuth();
  };

  const activateYearMutation = useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/api/taxonomies/academic-years/${id}/activate`, { method: "PATCH" }),
    onSuccess: async () => {
      await reloadTaxonomies();
      toast("success", "Tahun ajaran aktif diperbarui.");
    },
  });

  const duplicateCalendarMutation = useMutation({
    mutationFn: () =>
      apiRequest<{ copiedEvents: number; copiedTasks: number }>(
        `/api/taxonomies/academic-years/${dupModalYearId}/duplicate-calendar`,
        {
          method: "POST",
          body: JSON.stringify({
            targetName,
            targetStartDate: targetStart,
            targetEndDate: targetEnd,
            yearShift: 1,
            includeTaskBlueprints: true,
            activateTarget,
          }),
        },
      ),
    onSuccess: async (res) => {
      await reloadTaxonomies();
      setDupModalYearId(null);
      toast(
        "success",
        `Tahun Ajaran ${targetName} dibuat!`,
        `${res.copiedEvents} kegiatan & ${res.copiedTasks} checklist desain disalin otomatis.`,
      );
    },
    onError: (err: Error) => toast("error", "Gagal menduplikasi kalender", err.message),
  });

  const createCatMutation = useMutation({
    mutationFn: () =>
      apiRequest("/api/taxonomies/categories", {
        method: "POST",
        body: JSON.stringify({
          parentId: catParentId || null,
          codeNum: catCode,
          name: catName,
        }),
      }),
    onSuccess: async () => {
      await reloadTaxonomies();
      setNewCatOpen(false);
      setCatName("");
      toast("success", "Kategori baru disimpan.");
    },
  });

  const createThemeMutation = useMutation({
    mutationFn: () =>
      apiRequest("/api/taxonomies/themes", {
        method: "POST",
        body: JSON.stringify({
          name: themeName,
          primaryHex,
          secondaryHex,
          accentHex,
          bgSoftHex: "#F8FAFC",
          usageHint,
        }),
      }),
    onSuccess: async () => {
      await reloadTaxonomies();
      setNewThemeOpen(false);
      setThemeName("");
      toast("success", "Tema warna baru ditambahkan.");
    },
  });

  const createFormatMutation = useMutation({
    mutationFn: () =>
      apiRequest("/api/taxonomies/formats", {
        method: "POST",
        body: JSON.stringify({
          name: fmtName,
          mediaType: fmtMedia,
          defaultWidth: Number(fmtWidth),
          defaultHeight: Number(fmtHeight),
          defaultUnit: fmtUnit,
          defaultOrientation: fmtOrient,
          defaultRatio: fmtRatio,
        }),
      }),
    onSuccess: async () => {
      await reloadTaxonomies();
      setNewFormatOpen(false);
      setFmtName("");
      toast("success", "Preset format desain ditambahkan.");
    },
  });

  const parentCats = (taxonomies?.categories ?? []).filter((c) => !c.parentId);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Master Data &amp; Tahun Ajaran</h1>
        <p className="mt-1 text-sm text-slate-600">
          Kelola Tahun Ajaran (dengan fitur Duplikasi Kalender 1-Klik), 15 Kategori, 10 Tema Warna,
          dan 14 Preset Format Ukuran.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200">
        {[
          { key: "years", label: "Tahun Ajaran" },
          { key: "categories", label: `Kategori (${parentCats.length})` },
          { key: "themes", label: `Tema Warna (${taxonomies?.themes.length ?? 0})` },
          { key: "formats", label: `Preset Format (${taxonomies?.formats.length ?? 0})` },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key as typeof tab)}
            className={`border-b-2 px-4 py-2.5 text-sm font-bold ${
              tab === t.key
                ? "border-[#0F2942] text-[#0F2942]"
                : "border-transparent text-slate-500"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "years" ? (
        <div className="grid gap-4 md:grid-cols-2">
          {(taxonomies?.academicYears ?? []).map((y) => (
            <div
              key={y.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs"
            >
              <div>
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-extrabold text-slate-900">TA {y.name}</h2>
                  {y.isActive ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Aktif
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 text-sm text-slate-600">
                  Periode: {y.startDate} s.d. {y.endDate}
                </p>
              </div>
              <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                {!y.isActive ? (
                  <button
                    type="button"
                    onClick={() => activateYearMutation.mutate(y.id)}
                    className="min-h-[38px] rounded-xl border border-slate-200 px-3.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    Jadikan Aktif
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setDupModalYearId(y.id)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#0F2942] px-4 text-xs font-bold text-white hover:bg-[#163A5F]"
                >
                  <CopyPlus className="h-3.5 w-3.5" /> Duplikasi Kerangka Kalender ke TA Baru
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : tab === "categories" ? (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setNewCatOpen(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#0F2942] px-4 text-xs font-bold text-white"
            >
              <Plus className="h-4 w-4" /> Tambah Kategori / Subkategori
            </button>
          </div>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {parentCats.map((cat) => {
              const children = (taxonomies?.categories ?? []).filter((c) => c.parentId === cat.id);
              return (
                <div key={cat.id} className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="flex items-center gap-2">
                    <FolderTree className="h-4 w-4 text-[#0F2942]" />
                    <span className="font-mono text-xs font-bold text-slate-500">
                      {cat.codeNum}
                    </span>
                    <h3 className="text-sm font-extrabold text-slate-900">{cat.name}</h3>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {children.map((sc) => (
                      <span
                        key={sc.id}
                        className="rounded-lg bg-slate-100 px-2 py-0.5 text-xs text-slate-700"
                      >
                        {sc.name}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : tab === "themes" ? (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setNewThemeOpen(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#0F2942] px-4 text-xs font-bold text-white"
            >
              <Palette className="h-4 w-4" /> + Tambah Tema Warna
            </button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {(taxonomies?.themes ?? []).map((th) => (
              <div key={th.id} className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="flex items-center gap-2">
                  <span
                    className="h-5 w-5 rounded-full"
                    style={{ backgroundColor: th.primaryHex }}
                  />
                  <span
                    className="h-5 w-5 rounded-full"
                    style={{ backgroundColor: th.secondaryHex }}
                  />
                  <span
                    className="h-5 w-5 rounded-full"
                    style={{ backgroundColor: th.accentHex }}
                  />
                  <h3 className="ml-1 text-sm font-extrabold text-slate-900">{th.name}</h3>
                </div>
                <p className="mt-1.5 text-xs text-slate-600">{th.usageHint}</p>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setNewFormatOpen(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#0F2942] px-4 text-xs font-bold text-white"
            >
              <Ruler className="h-4 w-4" /> + Tambah Preset Format
            </button>
          </div>
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-3">Format</th>
                  <th className="px-4 py-3">Ukuran Default</th>
                  <th className="px-4 py-3">Orientasi &amp; Rasio</th>
                  <th className="px-4 py-3">Panduan Cetak / Ekspor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(taxonomies?.formats ?? []).map((f) => (
                  <tr key={f.id}>
                    <td className="px-4 py-3 font-bold text-slate-900">{f.name}</td>
                    <td className="px-4 py-3 font-mono text-xs">
                      {f.defaultWidth} × {f.defaultHeight} {f.defaultUnit}
                    </td>
                    <td className="px-4 py-3 text-xs capitalize">
                      {f.defaultOrientation} ({f.defaultRatio})
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{f.printGuideline}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Duplicate Academic Year Modal */}
      <Modal
        open={Boolean(dupModalYearId)}
        onClose={() => setDupModalYearId(null)}
        title="Duplikasi Kerangka Kalender ke Tahun Ajaran Baru"
        subtitle="Menyalin seluruh agenda kegiatan dan checklist kebutuhan desain dengan tahun digeser otomatis (+1 tahun)."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            duplicateCalendarMutation.mutate();
          }}
          className="space-y-3.5"
        >
          <div>
            <label className="block text-xs font-bold text-slate-700">Nama Tahun Ajaran Baru</label>
            <input
              type="text"
              required
              value={targetName}
              onChange={(e) => setTargetName(e.target.value)}
              className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-slate-700">Tanggal Mulai</label>
              <input
                type="date"
                required
                value={targetStart}
                onChange={(e) => setTargetStart(e.target.value)}
                className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700">Tanggal Selesai</label>
              <input
                type="date"
                required
                value={targetEnd}
                onChange={(e) => setTargetEnd(e.target.value)}
                className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={activateTarget}
              onChange={(e) => setActivateTarget(e.target.checked)}
              className="h-4 w-4 rounded"
            />
            Langsung jadikan sebagai Tahun Ajaran Aktif
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setDupModalYearId(null)}
              className="min-h-[40px] rounded-xl border border-slate-200 px-4 text-sm font-semibold"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={duplicateCalendarMutation.isPending}
              className="min-h-[40px] rounded-xl bg-[#0F2942] px-5 text-sm font-bold text-white"
            >
              {duplicateCalendarMutation.isPending ? "Menyalin..." : "Duplikasi Kalender"}
            </button>
          </div>
        </form>
      </Modal>

      {/* New Category Modal */}
      <Modal open={newCatOpen} onClose={() => setNewCatOpen(false)} title="Tambah Kategori">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createCatMutation.mutate();
          }}
          className="space-y-3"
        >
          <select
            value={catParentId}
            onChange={(e) => setCatParentId(e.target.value)}
            className="min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm"
          >
            <option value="">-- Kategori Utama --</option>
            {parentCats.map((c) => (
              <option key={c.id} value={c.id}>
                Subkategori di bawah: {c.name}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={catCode}
            onChange={(e) => setCatCode(e.target.value)}
            placeholder="Nomor Kode (mis. 16)"
            className="min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm"
          />
          <input
            type="text"
            required
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
            placeholder="Nama Kategori / Subkategori"
            className="min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm"
          />
          <div className="flex justify-end gap-2">
            <button
              type="submit"
              className="min-h-[40px] rounded-xl bg-[#0F2942] px-5 text-sm font-bold text-white"
            >
              Simpan
            </button>
          </div>
        </form>
      </Modal>

      {/* New Theme Modal */}
      <Modal open={newThemeOpen} onClose={() => setNewThemeOpen(false)} title="Tambah Tema Warna">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createThemeMutation.mutate();
          }}
          className="space-y-3"
        >
          <input
            type="text"
            required
            value={themeName}
            onChange={(e) => setThemeName(e.target.value)}
            placeholder="Nama Tema Warna"
            className="min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm"
          />
          <div className="grid grid-cols-3 gap-2">
            <label className="text-xs font-bold">
              Primer
              <input
                type="color"
                value={primaryHex}
                onChange={(e) => setPrimaryHex(e.target.value)}
                className="mt-1 h-10 w-full rounded"
              />
            </label>
            <label className="text-xs font-bold">
              Sekunder
              <input
                type="color"
                value={secondaryHex}
                onChange={(e) => setSecondaryHex(e.target.value)}
                className="mt-1 h-10 w-full rounded"
              />
            </label>
            <label className="text-xs font-bold">
              Aksen
              <input
                type="color"
                value={accentHex}
                onChange={(e) => setAccentHex(e.target.value)}
                className="mt-1 h-10 w-full rounded"
              />
            </label>
          </div>
          <input
            type="text"
            value={usageHint}
            onChange={(e) => setUsageHint(e.target.value)}
            placeholder="Keterangan penggunaan"
            className="min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm"
          />
          <div className="flex justify-end">
            <button
              type="submit"
              className="min-h-[40px] rounded-xl bg-[#0F2942] px-5 text-sm font-bold text-white"
            >
              Simpan Tema
            </button>
          </div>
        </form>
      </Modal>

      {/* New Format Modal */}
      <Modal
        open={newFormatOpen}
        onClose={() => setNewFormatOpen(false)}
        title="Tambah Preset Format"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createFormatMutation.mutate();
          }}
          className="space-y-3"
        >
          <input
            type="text"
            required
            value={fmtName}
            onChange={(e) => setFmtName(e.target.value)}
            placeholder="Nama Format (mis. Kartu Ucapan)"
            className="min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm"
          />
          <input
            type="text"
            required
            value={fmtMedia}
            onChange={(e) => setFmtMedia(e.target.value)}
            placeholder="Jenis Media"
            className="min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm"
          />
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <input
              type="number"
              value={fmtWidth}
              onChange={(e) => setFmtWidth(e.target.value)}
              className="min-h-[40px] rounded-xl border border-slate-200 px-2.5 text-sm"
            />
            <input
              type="number"
              value={fmtHeight}
              onChange={(e) => setFmtHeight(e.target.value)}
              className="min-h-[40px] rounded-xl border border-slate-200 px-2.5 text-sm"
            />
            <select
              value={fmtUnit}
              onChange={(e) => setFmtUnit(e.target.value as "px" | "cm" | "mm")}
              className="min-h-[40px] rounded-xl border border-slate-200 px-2 text-sm"
            >
              <option value="px">px</option>
              <option value="cm">cm</option>
              <option value="mm">mm</option>
            </select>
            <input
              type="text"
              value={fmtRatio}
              onChange={(e) => setFmtRatio(e.target.value)}
              placeholder="Rasio"
              className="min-h-[40px] rounded-xl border border-slate-200 px-2.5 text-sm"
            />
          </div>
          <select
            value={fmtOrient}
            onChange={(e) => setFmtOrient(e.target.value as "square" | "landscape" | "portrait")}
            className="min-h-[40px] w-full rounded-xl border border-slate-200 px-3 text-sm"
          >
            <option value="square">Square</option>
            <option value="landscape">Landscape</option>
            <option value="portrait">Portrait</option>
          </select>
          <div className="flex justify-end">
            <button
              type="submit"
              className="min-h-[40px] rounded-xl bg-[#0F2942] px-5 text-sm font-bold text-white"
            >
              Simpan Format
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
