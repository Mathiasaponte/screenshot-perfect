import { normalizePhysicalCode, platePermanentUrl } from "./rules";

export type PlateCsvPreview = { codes: string[]; errors: string[]; rows: number };

/** Small RFC-4180 reader: quoted cells, escaped quotes and CRLF are supported without a dependency. */
export function parseCsvCells(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const source = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];
    if (quoted) {
      if (char === '"' && source[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === ",") {
      row.push(cell);
      cell = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && source[i + 1] === "\n") i += 1;
      row.push(cell);
      cell = "";
      if (row.some((value) => value.trim())) rows.push(row);
      row = [];
    } else cell += char;
  }
  row.push(cell);
  if (row.some((value) => value.trim())) rows.push(row);
  return rows;
}

export function previewPlateCsv(
  text: string,
  existingCodes: Array<string | null> = [],
): PlateCsvPreview {
  const table = parseCsvCells(text);
  if (!table.length) return { codes: [], errors: ["El archivo CSV está vacío."], rows: 0 };
  const headers = table[0]!.map((value) => value.trim().toLowerCase());
  const codeIndex = headers.findIndex(
    (value) => value === "codigo" || value === "código" || value === "code",
  );
  if (codeIndex < 0)
    return { codes: [], errors: ["Falta la columna obligatoria «codigo»."], rows: 0 };
  const urlIndex = headers.indexOf("url");
  const codes: string[] = [];
  const errors: string[] = [];
  const seen = new Set<string>();
  const existing = new Set(existingCodes.filter((code): code is string => Boolean(code)));
  for (let index = 1; index < table.length; index += 1) {
    const cells = table[index]!;
    const raw = cells[codeIndex]?.trim() ?? "";
    if (!raw) continue;
    const code = normalizePhysicalCode(raw);
    if (!code) {
      errors.push(`Fila ${index + 1}: código inválido «${raw}».`);
      continue;
    }
    if (seen.has(code)) errors.push(`Fila ${index + 1}: ${code} está duplicado en el archivo.`);
    if (existing.has(code))
      errors.push(`Fila ${index + 1}: ${code} ya existe; no se sobrescribirá.`);
    const suppliedUrl = urlIndex >= 0 ? cells[urlIndex]?.trim() : "";
    if (suppliedUrl && suppliedUrl !== platePermanentUrl(code))
      errors.push(`Fila ${index + 1}: la URL no corresponde a ${platePermanentUrl(code)}.`);
    seen.add(code);
    codes.push(code);
  }
  return { codes, errors, rows: codes.length };
}

function csvCell(value: string) {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}
export function toPlateLotCsv(rows: Array<{ codigo: string; estado: string; lote: string }>) {
  const lines = [
    "codigo,url,estado,lote",
    ...rows.map((row) =>
      [row.codigo, platePermanentUrl(row.codigo), row.estado, row.lote].map(csvCell).join(","),
    ),
  ];
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}
