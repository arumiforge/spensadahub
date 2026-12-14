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
      toast("success", "Active academic year updated.");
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
        `Academic Year ${targetName} created!`,
        `${res.copiedEvents} events & ${res.copiedTasks} design checklists copied automatically.`,
      );
    },
    onError: (err: Error) => toast("error", "Failed to duplicate calendar", err.message),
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
      toast("success", "New category saved.");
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
      toast("success", "New theme added.");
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
      toast("success", "Design format preset added.");
    },
  });

  const parentCats = (taxonomies?.categories ?? []).filter((c) => !c.parentId);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="SYSTEM / TAXONOMIES & ACADEMIC YEARS"
        title="Taxonomies & Academic Years"
        description="Manage Academic Years (including 1-Click Calendar Duplication), 15 Categories, 10 Color Themes, and 14 Dimension Format Presets."
      />

      <div className="ds-tabs">
        {[
          { key: "years", label: "Academic Years" },
          { key: "categories", label: `Categories (${parentCats.length})` },
          { key: "themes", label: `Color Themes (${taxonomies?.themes.length ?? 0})` },
          { key: "formats", label: `Format Presets (${taxonomies?.formats.length ?? 0})` },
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
                  <h2 className="text-[18px] font-semibold text-[#0A0A0A]">AY {y.name}</h2>
                  {y.isActive ? (
                    <span className="inline-flex items-center gap-1 rounded border border-[#0A0A0A] bg-[#0A0A0A] px-2.5 py-0.5 font-mono text-[11px] font-medium text-white uppercase">
                      <CheckCircle2 className="h-3 w-3" /> Active
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 font-mono text-[12.5px] text-[#525252]">
                  Period: {y.startDate} to {y.endDate}
                </p>
              </div>
              <div className="mt-4 flex flex-wrap gap-2 border-t border-[#EDEDED] pt-4">
                {!y.isActive ? (
                  <button
                    type="button"
                    onClick={() => activateYearMutation.mutate(y.id)}
                    className="ds-btn-secondary"
                  >
                    Set as Active
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setDupModalYearId(y.id)}
                  className="ds-btn-primary"
                >
                  <CopyPlus className="h-3.5 w-3.5" /> Duplicate Calendar Framework to New AY
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : tab === "categories" ? (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button type="button" onClick={() => setNewCatOpen(true)} className="ds-btn-primary">
              <Plus className="h-3.5 w-3.5" /> Add Category / Subcategory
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
              <Palette className="h-3.5 w-3.5" /> + Add Color Theme
            </button>
          </div>
          <div className="ds-panel overflow-hidden">
            <div className="overflow-x-auto">
              <table className="ds-table">
                <thead>
                  <tr>
                    <th>Theme Name</th>
                    <th>Usage Hint</th>
                    <th>Primary HEX</th>
                    <th>Secondary HEX</th>
                    <th>Accent HEX</th>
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
              <Ruler className="h-3.5 w-3.5" /> + Add Format Preset
            </button>
          </div>
          <div className="ds-panel overflow-hidden">
            <div className="overflow-x-auto">
              <table className="ds-table">
                <thead>
                  <tr>
                    <th>Format</th>
                    <th>Default Dimensions</th>
                    <th>Orientation &amp; Ratio</th>
                    <th>Print / Export Guideline</th>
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
        title="Duplicate Calendar Framework to New Academic Year"
        subtitle="Copies all event schedules and design checklist blueprints automatically shifted by +1 year."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            duplicateCalendarMutation.mutate();
          }}
          className="space-y-3.5"
        >
          <div>
            <label className="ds-label">New Academic Year Name</label>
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
              <label className="ds-label">Start Date</label>
              <input
                type="date"
                required
                value={targetStart}
                onChange={(e) => setTargetStart(e.target.value)}
                className="ds-input"
              />
            </div>
            <div>
              <label className="ds-label">End Date</label>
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
            Activate immediately as the current Academic Year
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setDupModalYearId(null)}
              className="ds-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={duplicateCalendarMutation.isPending}
              className="ds-btn-primary"
            >
              {duplicateCalendarMutation.isPending ? "Copying..." : "Duplicate Calendar"}
            </button>
          </div>
        </form>
      </Modal>

      {/* New Category Modal */}
      <Modal open={newCatOpen} onClose={() => setNewCatOpen(false)} title="Add Category">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createCatMutation.mutate();
          }}
          className="space-y-3"
        >
          <div>
            <label className="ds-label">Parent Category</label>
            <select
              value={catParentId}
              onChange={(e) => setCatParentId(e.target.value)}
              className="ds-select"
            >
              <option value="">-- Top-Level Category --</option>
              {parentCats.map((c) => (
                <option key={c.id} value={c.id}>
                  Subcategory under: {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="ds-label">Code Number</label>
            <input
              type="text"
              value={catCode}
              onChange={(e) => setCatCode(e.target.value)}
              placeholder="Code number (e.g., 16)"
              className="ds-input font-mono"
            />
          </div>
          <div>
            <label className="ds-label">Category / Subcategory Name</label>
            <input
              type="text"
              required
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="Category or Subcategory Name"
              className="ds-input"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="submit" className="ds-btn-primary">
              Save
            </button>
          </div>
        </form>
      </Modal>

      {/* New Theme Modal */}
      <Modal open={newThemeOpen} onClose={() => setNewThemeOpen(false)} title="Add Color Theme">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createThemeMutation.mutate();
          }}
          className="space-y-3"
        >
          <div>
            <label className="ds-label">Theme Name</label>
            <input
              type="text"
              required
              value={themeName}
              onChange={(e) => setThemeName(e.target.value)}
              placeholder="Color Theme Name"
              className="ds-input"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="ds-label">Primary HEX</label>
              <input
                type="text"
                value={primaryHex}
                onChange={(e) => setPrimaryHex(e.target.value)}
                placeholder="#0A0A0A"
                className="ds-input font-mono text-[12px]"
              />
            </div>
            <div>
              <label className="ds-label">Secondary HEX</label>
              <input
                type="text"
                value={secondaryHex}
                onChange={(e) => setSecondaryHex(e.target.value)}
                placeholder="#404040"
                className="ds-input font-mono text-[12px]"
              />
            </div>
            <div>
              <label className="ds-label">Accent HEX</label>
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
            <label className="ds-label">Usage Notes</label>
            <input
              type="text"
              value={usageHint}
              onChange={(e) => setUsageHint(e.target.value)}
              placeholder="Usage hint"
              className="ds-input"
            />
          </div>
          <div className="flex justify-end">
            <button type="submit" className="ds-btn-primary">
              Save Theme
            </button>
          </div>
        </form>
      </Modal>

      {/* New Format Modal */}
      <Modal open={newFormatOpen} onClose={() => setNewFormatOpen(false)} title="Add Format Preset">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createFormatMutation.mutate();
          }}
          className="space-y-3"
        >
          <div>
            <label className="ds-label">Format Name</label>
            <input
              type="text"
              required
              value={fmtName}
              onChange={(e) => setFmtName(e.target.value)}
              placeholder="Format Name (e.g., Greeting Card)"
              className="ds-input"
            />
          </div>
          <div>
            <label className="ds-label">Media Type</label>
            <input
              type="text"
              required
              value={fmtMedia}
              onChange={(e) => setFmtMedia(e.target.value)}
              placeholder="Media Type"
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
              placeholder="Ratio"
              className="ds-input font-mono"
            />
          </div>
          <div>
            <label className="ds-label">Orientation</label>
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
              Save Format
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
