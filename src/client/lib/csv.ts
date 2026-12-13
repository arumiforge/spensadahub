/**
 * Lightweight RFC-4180 CSV parser handling quoted fields, commas, and BOM.
 */
export function parseCsvRecords(rawText: string): Array<Record<string, string>> {
  const text = rawText.replace(/^\uFEFF/, "").trim();
  if (!text) return [];

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === "," || ch === ";") {
      // Support comma or semicolon Excel Indonesian exports when not inside quotes
      if (ch === ";" && rows.length === 0 && !text.split("\n")[0]?.includes(",")) {
        row.push(cell.trim());
        cell = "";
      } else if (ch === ",") {
        row.push(cell.trim());
        cell = "";
      } else {
        cell += ch;
      }
    } else if (ch === "\r" && next === "\n") {
      row.push(cell.trim());
      rows.push(row);
      row = [];
      cell = "";
      i++;
    } else if (ch === "\n" || ch === "\r") {
      row.push(cell.trim());
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    rows.push(row);
  }

  if (rows.length < 2) return [];
  const headers = rows[0]!.map((h) => h.trim().toLowerCase());
  const out: Array<Record<string, string>> = [];

  for (let r = 1; r < rows.length; r++) {
    const vals = rows[r]!;
    if (vals.every((v) => v === "")) continue;
    const obj: Record<string, string> = {};
    for (let c = 0; c < headers.length; c++) {
      const key = headers[c];
      if (key) obj[key] = vals[c] ?? "";
    }
    out.push(obj);
  }
  return out;
}

export function downloadTextFile(
  filename: string,
  content: string,
  mime = "text/csv;charset=utf-8",
) {
  const blob = new Blob([`\uFEFF${content}`], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
