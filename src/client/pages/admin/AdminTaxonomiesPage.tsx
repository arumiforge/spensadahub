import { useMutation } from "@tanstack/react-query";
import { CheckCircle2, CopyPlus, FolderTree, Palette, Plus, Ruler } from "lucide-react";
import { useState } from "react";
import { PageHeader } from "../../components/ui/ConsolePrimitives";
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
  const [primaryHex, setPrimaryHex] = useState("#0A0A0A");
  const [secondaryHex, setSecondaryHex] = useState("#404040");
  const [accentHex, setAccentHex] = useState("#737373");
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
          bgSoftHex: "#FAFAFA",
          usageHint,
        }),
      }),
    onSuccess: async () => {
      await reloadTaxonomies();
      setNewThemeOpen(false);
      setThemeName("");
      toast("success", "Tema baru ditambahkan.");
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
      <PageHeader
        eyebrow="SYSTEM / TAXONOMIES & ACADEMIC YEARS"
        title="Master Data & Tahun Ajaran"
        description="Kelola Tahun Ajaran (termasuk Duplikasi Kalender 1-Klik), 15 Kategori, 10 Tema Warna, dan 14 Preset Format Ukuran."
      />

      <div className="ds-tabs">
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
            className={tab === t.key ? "ds-tab ds-tab-active" : "ds-tab"}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "years" ? (
        <div className="grid gap-4 md:grid-cols-2">
          {(taxonomies?.academicYears ?? []).map((y) => (
            <div key={y.id} className="ds-panel flex flex-col justify-between p-5">
              <div>
                <div className="flex items-center justify-between">
                  <h2 className="text-[18px] font-semibold text-[#0A0A0A]">TA {y.name}</h2>
                  {y.isActive ? (
                    <span className="inline-flex items-center gap-1 rounded border border-[#0A0A0A] bg-[#0A0A0A] px-2.5 py-0.5 font-mono text-[11px] font-medium text-white uppercase">
                      <CheckCircle2 className="h-3 w-3" /> Aktif
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 font-mono text-[12.5px] text-[#525252]">
                  Periode: {y.startDate} s.d. {y.endDate}
                </p>
              </div>
              <div className="mt-4 flex flex-wrap gap-2 border-t border-[#EDEDED] pt-4">
                {!y.isActive ? (
                  <button
                    type="button"
                    onClick={() => activateYearMutation.mutate(y.id)}
                    className="ds-btn-secondary"
                  >
                    Jadikan Aktif
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setDupModalYearId(y.id)}
                  className="ds-btn-primary"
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
            <button type="button" onClick={() => setNewCatOpen(true)} className="ds-btn-primary">
              <Plus className="h-3.5 w-3.5" /> Tambah Kategori / Subkategori
            </button>
          </div>
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {parentCats.map((cat) => {
              const children = (taxonomies?.categories ?? []).filter((c) => c.parentId === cat.id);
              return (
                <div key={cat.id} className="ds-panel p-4">
                  <div className="flex items-center gap-2">
                    <FolderTree className="h-4 w-4 text-[#0A0A0A]" />
                    <span className="ds-code">{cat.codeNum}</span>
                    <h3 className="text-[14px] font-semibold text-[#0A0A0A]">{cat.name}</h3>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {children.map((sc) => (
                      <span
                        key={sc.id}
                        className="rounded border border-[#E5E5E5] bg-[#FAFAFA] px-2 py-0.5 text-[11.5px] text-[#404040]"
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
            <button type="button" onClick={() => setNewThemeOpen(true)} className="ds-btn-primary">
              <Palette className="h-3.5 w-3.5" /> + Tambah Tema Warna
            </button>
          </div>
          <div className="ds-panel overflow-hidden">
            <div className="overflow-x-auto">
              <table className="ds-table">
                <thead>
                  <tr>
                    <th>Nama Tema</th>
                    <th>Panduan Penggunaan</th>
                    <th>Primer HEX</th>
                    <th>Sekunder HEX</th>
                    <th>Aksen HEX</th>
                  </tr>
                </thead>
                <tbody>
                  {(taxonomies?.themes ?? []).map((th) => (
                    <tr key={th.id}>
                      <td className="font-semibold text-[#0A0A0A]">{th.name}</td>
                      <td className="text-[12.5px] text-[#525252]">{th.usageHint}</td>
                      <td>
                        <span className="ds-code">{th.primaryHex}</span>
                      </td>
                      <td>
                        <span className="ds-code">{th.secondaryHex}</span>
                      </td>
                      <td>
                        <span className="ds-code">{th.accentHex}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button type="button" onClick={() => setNewFormatOpen(true)} className="ds-btn-primary">
              <Ruler className="h-3.5 w-3.5" /> + Tambah Preset Format
            </button>
          </div>
          <div className="ds-panel overflow-hidden">
            <div className="overflow-x-auto">
              <table className="ds-table">
                <thead>
                  <tr>
                    <th>Format</th>
                    <th>Ukuran Default</th>
                    <th>Orientasi &amp; Rasio</th>
                    <th>Panduan Cetak / Ekspor</th>
                  </tr>
                </thead>
                <tbody>
                  {(taxonomies?.formats ?? []).map((f) => (
                    <tr key={f.id}>
                      <td className="font-semibold text-[#0A0A0A]">{f.name}</td>
                      <td className="font-mono text-[12px]">
                        {f.defaultWidth} × {f.defaultHeight} {f.defaultUnit}
                      </td>
                      <td className="text-[12.5px] capitalize">
                        {f.defaultOrientation} ({f.defaultRatio})
                      </td>
                      <td className="text-[12.5px] text-[#525252]">{f.printGuideline}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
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
            <label className="ds-label">Nama Tahun Ajaran Baru</label>
            <input
              type="text"
              required
              value={targetName}
              onChange={(e) => setTargetName(e.target.value)}
              className="ds-input"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="ds-label">Tanggal Mulai</label>
              <input
                type="date"
                required
                value={targetStart}
                onChange={(e) => setTargetStart(e.target.value)}
                className="ds-input"
              />
            </div>
            <div>
              <label className="ds-label">Tanggal Selesai</label>
              <input
                type="date"
                required
                value={targetEnd}
                onChange={(e) => setTargetEnd(e.target.value)}
                className="ds-input"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-[13px] font-medium text-[#262626]">
            <input
              type="checkbox"
              checked={activateTarget}
              onChange={(e) => setActivateTarget(e.target.checked)}
              className="h-4 w-4 rounded border-[#BDBDBD] accent-[#0A0A0A]"
            />
            Langsung jadikan sebagai Tahun Ajaran Aktif
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setDupModalYearId(null)}
              className="ds-btn-secondary"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={duplicateCalendarMutation.isPending}
              className="ds-btn-primary"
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
          <div>
            <label className="ds-label">Induk Kategori</label>
            <select
              value={catParentId}
              onChange={(e) => setCatParentId(e.target.value)}
              className="ds-select"
            >
              <option value="">-- Kategori Utama --</option>
              {parentCats.map((c) => (
                <option key={c.id} value={c.id}>
                  Subkategori di bawah: {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="ds-label">Nomor Kode</label>
            <input
              type="text"
              value={catCode}
              onChange={(e) => setCatCode(e.target.value)}
              placeholder="Nomor Kode (mis. 16)"
              className="ds-input font-mono"
            />
          </div>
          <div>
            <label className="ds-label">Nama Kategori / Subkategori</label>
            <input
              type="text"
              required
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="Nama Kategori / Subkategori"
              className="ds-input"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="submit" className="ds-btn-primary">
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
          <div>
            <label className="ds-label">Nama Tema</label>
            <input
              type="text"
              required
              value={themeName}
              onChange={(e) => setThemeName(e.target.value)}
              placeholder="Nama Tema Warna"
              className="ds-input"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="ds-label">Primer HEX</label>
              <input
                type="text"
                value={primaryHex}
                onChange={(e) => setPrimaryHex(e.target.value)}
                placeholder="#0A0A0A"
                className="ds-input font-mono text-[12px]"
              />
            </div>
            <div>
              <label className="ds-label">Sekunder HEX</label>
              <input
                type="text"
                value={secondaryHex}
                onChange={(e) => setSecondaryHex(e.target.value)}
                placeholder="#404040"
                className="ds-input font-mono text-[12px]"
              />
            </div>
            <div>
              <label className="ds-label">Aksen HEX</label>
              <input
                type="text"
                value={accentHex}
                onChange={(e) => setAccentHex(e.target.value)}
                placeholder="#737373"
                className="ds-input font-mono text-[12px]"
              />
            </div>
          </div>
          <div>
            <label className="ds-label">Keterangan Penggunaan</label>
            <input
              type="text"
              value={usageHint}
              onChange={(e) => setUsageHint(e.target.value)}
              placeholder="Keterangan penggunaan"
              className="ds-input"
            />
          </div>
          <div className="flex justify-end">
            <button type="submit" className="ds-btn-primary">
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
          <div>
            <label className="ds-label">Nama Format</label>
            <input
              type="text"
              required
              value={fmtName}
              onChange={(e) => setFmtName(e.target.value)}
              placeholder="Nama Format (mis. Kartu Ucapan)"
              className="ds-input"
            />
          </div>
          <div>
            <label className="ds-label">Jenis Media</label>
            <input
              type="text"
              required
              value={fmtMedia}
              onChange={(e) => setFmtMedia(e.target.value)}
              placeholder="Jenis Media"
              className="ds-input"
            />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <input
              type="number"
              value={fmtWidth}
              onChange={(e) => setFmtWidth(e.target.value)}
              className="ds-input font-mono"
            />
            <input
              type="number"
              value={fmtHeight}
              onChange={(e) => setFmtHeight(e.target.value)}
              className="ds-input font-mono"
            />
            <select
              value={fmtUnit}
              onChange={(e) => setFmtUnit(e.target.value as "px" | "cm" | "mm")}
              className="ds-select"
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
              className="ds-input font-mono"
            />
          </div>
          <div>
            <label className="ds-label">Orientasi</label>
            <select
              value={fmtOrient}
              onChange={(e) => setFmtOrient(e.target.value as "square" | "landscape" | "portrait")}
              className="ds-select"
            >
              <option value="square">Square</option>
              <option value="landscape">Landscape</option>
              <option value="portrait">Portrait</option>
            </select>
          </div>
          <div className="flex justify-end">
            <button type="submit" className="ds-btn-primary">
              Simpan Format
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
