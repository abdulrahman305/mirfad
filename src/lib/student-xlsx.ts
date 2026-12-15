import { strFromU8, unzipSync } from "fflate";

const MAX_XLSX_BYTES = 2 * 1024 * 1024;
const MAX_EXPANDED_BYTES = 8 * 1024 * 1024;
const MAX_STUDENT_ROWS = 1000;
const REQUIRED_PARTS = new Set([
  "xl/workbook.xml",
  "xl/_rels/workbook.xml.rels",
  "xl/sharedStrings.xml"
]);

export class StudentXlsxParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StudentXlsxParseError";
  }
}

export function parseStudentXlsx(bytes: Uint8Array): string {
  if (bytes.byteLength === 0 || bytes.byteLength > MAX_XLSX_BYTES) {
    throw new StudentXlsxParseError("Excel files must be between 1 byte and 2 MB.");
  }

  let expandedBytes = 0;
  let extractedParts = 0;
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes, {
      filter: (file) => {
        const allowed = REQUIRED_PARTS.has(file.name) || /^xl\/worksheets\/[^/]+\.xml$/.test(file.name);
        if (!allowed) return false;
        if (!Number.isFinite(file.originalSize) || file.originalSize > 4 * 1024 * 1024) {
          throw new StudentXlsxParseError("An Excel workbook part exceeds the safe size limit.");
        }
        expandedBytes += file.originalSize;
        extractedParts += 1;
        if (expandedBytes > MAX_EXPANDED_BYTES || extractedParts > 10) {
          throw new StudentXlsxParseError("The Excel workbook expands beyond the safe import limit.");
        }
        return true;
      }
    });
  } catch (error) {
    if (error instanceof StudentXlsxParseError) throw error;
    throw new StudentXlsxParseError("The Excel workbook is damaged or uses an unsupported compression format.");
  }

  const workbook = files["xl/workbook.xml"];
  const relationships = files["xl/_rels/workbook.xml.rels"];
  if (!workbook || !relationships) {
    throw new StudentXlsxParseError("The file is not a supported .xlsx workbook.");
  }

  const workbookXml = strFromU8(workbook);
  const relationshipXml = strFromU8(relationships);
  const sheet = /<sheet\b([^>]*)\/?\s*>/i.exec(workbookXml);
  const relationshipId = sheet && /(?:r:)?id="([^"]+)"/.exec(sheet[1])?.[1];
  if (!relationshipId) throw new StudentXlsxParseError("The workbook does not contain a readable worksheet.");
  const relationship = [...relationshipXml.matchAll(/<Relationship\b([^>]*)\/?\s*>/gi)]
    .find((match) => /\bId="([^"]+)"/.exec(match[1])?.[1] === relationshipId);
  const target = relationship && /\bTarget="([^"]+)"/.exec(relationship[1])?.[1];
  if (!target || target.includes("..") || target.startsWith("http:") || target.startsWith("https:")) {
    throw new StudentXlsxParseError("The first worksheet has an invalid workbook relationship.");
  }
  const worksheetPath = target.startsWith("/")
    ? target.slice(1)
    : `xl/${target.replace(/^\.\//, "")}`;
  const worksheet = files[worksheetPath];
  if (!worksheet || !worksheetPath.startsWith("xl/worksheets/")) {
    throw new StudentXlsxParseError("The first worksheet could not be read.");
  }

  const sharedStrings = files["xl/sharedStrings.xml"]
    ? [...strFromU8(files["xl/sharedStrings.xml"]).matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/gi)]
        .map((match) => [...match[1].matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/gi)]
          .map((text) => decodeXml(text[1])).join(""))
    : [];
  const xml = strFromU8(worksheet);
  const rows: string[][] = [];

  for (const rowMatch of xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/gi)) {
    const cells: string[] = [];
    for (const cellMatch of rowMatch[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/gi)) {
      const attributes = cellMatch[1];
      const body = cellMatch[2] ?? "";
      const reference = /\br="([A-Z]+)\d+"/i.exec(attributes)?.[1];
      if (!reference) continue;
      if (/<f\b/i.test(body)) {
        throw new StudentXlsxParseError("Formula cells are not accepted. Save values before importing.");
      }
      const columnIndex = columnNumber(reference) - 1;
      if (columnIndex > 63) throw new StudentXlsxParseError("The worksheet has too many columns.");
      const type = /\bt="([^"]+)"/.exec(attributes)?.[1];
      let value = "";
      if (type === "inlineStr") {
        value = [...body.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/gi)]
          .map((text) => decodeXml(text[1])).join("");
      } else {
        const raw = /<v\b[^>]*>([\s\S]*?)<\/v>/i.exec(body)?.[1] ?? "";
        if (type === "s") {
          const index = Number(raw);
          if (!Number.isInteger(index) || index < 0 || index >= sharedStrings.length) {
            throw new StudentXlsxParseError("The workbook contains an invalid shared string reference.");
          }
          value = sharedStrings[index];
        } else {
          value = decodeXml(raw);
        }
      }
      cells[columnIndex] = value;
    }
    rows.push(cells);
    if (rows.length > MAX_STUDENT_ROWS + 1) {
      throw new StudentXlsxParseError("Import up to 1,000 students at a time.");
    }
  }

  if (rows.length < 2) throw new StudentXlsxParseError("The first worksheet must include a header and at least one student.");
  const width = Math.max(...rows.map((row) => row.length));
  if (width > 64) throw new StudentXlsxParseError("The worksheet has too many columns.");
  return rows.map((row) => Array.from({ length: width }, (_, index) => csvCell(row[index] ?? "")).join("\t")).join("\n");
}

function columnNumber(letters: string): number {
  let number = 0;
  for (const letter of letters.toUpperCase()) {
    number = number * 26 + letter.charCodeAt(0) - 64;
  }
  return number;
}

function decodeXml(value: string): string {
  return value.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (entity, name: string) => {
    if (name === "amp") return "&";
    if (name === "lt") return "<";
    if (name === "gt") return ">";
    if (name === "quot") return '"';
    if (name === "apos") return "'";
    const codePoint = name[1]?.toLowerCase() === "x"
      ? Number.parseInt(name.slice(2), 16)
      : Number.parseInt(name.slice(1), 10);
    if (!Number.isInteger(codePoint) || codePoint < 0 || codePoint > 0x10ffff) return "";
    return String.fromCodePoint(codePoint);
  });
}

function csvCell(value: string): string {
  return `"${value.replaceAll('"', '""')}"`;
}
