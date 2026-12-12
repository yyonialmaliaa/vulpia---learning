type Cell = string | number | boolean | null | undefined;

const BOM = String.fromCharCode(0xfeff);

const cell = (value: Cell) => {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\n;]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

/** CSV dengan BOM supaya huruf Indonesia terbaca benar saat dibuka di Excel */
export function toCsv(header: string[], rows: Cell[][]) {
  return BOM + [header, ...rows].map((line) => line.map(cell).join(",")).join("\r\n");
}

/**
 * Baca CSV menjadi baris-baris sel. Pemisah koma atau titik koma dikenali dari baris judul,
 * karena Excel berbahasa Indonesia biasanya menyimpan CSV dengan titik koma.
 */
export function parseCsv(text: string) {
  const source = text.startsWith(BOM) ? text.slice(1) : text;
  const firstLine = source.split(/\r?\n/, 1)[0] ?? "";
  const delimiter = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (quoted) {
      if (char === '"' && source[i + 1] === '"') {
        field += '"';
        i++;
      } else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"') quoted = true;
    else if (char === delimiter) {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && source[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += char;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.map((r) => r.map((c) => c.trim())).filter((r) => r.some((c) => c !== ""));
}
