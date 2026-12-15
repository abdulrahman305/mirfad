const MAX_CSV_BYTES = 2 * 1024 * 1024;
const MAX_STUDENT_ROWS = 1000;

export type CsvStudentRow = {
  studentNumber: string;
  firstName: string;
  lastName: string;
};

export class StudentCsvParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StudentCsvParseError";
  }
}

const headerAliases: Record<keyof CsvStudentRow, string[]> = {
  studentNumber: ["studentnumber", "student_number", "student number", "رقم الطالب", "الرقم الأكاديمي"],
  firstName: ["firstname", "first_name", "first name", "given name", "الاسم الأول", "الاسم"],
  lastName: ["lastname", "last_name", "last name", "family name", "اسم العائلة", "الاسم الأخير"]
};

/**
 * Parse a comma, semicolon, or tab-delimited student file. The caller should
 * pass the result to previewStudentImport before allowing any database write.
 */
export function parseStudentCsv(text: string): CsvStudentRow[] {
  if (new TextEncoder().encode(text).byteLength > MAX_CSV_BYTES) {
    throw new StudentCsvParseError("CSV files must be 2 MB or smaller.");
  }

  const normalized = text.replace(/^\uFEFF/, "");
  const delimiter = detectDelimiter(normalized);
  const records = parseRecords(normalized, delimiter)
    .filter((record) => record.some((cell) => cell.trim() !== ""));

  if (records.length < 2) {
    throw new StudentCsvParseError("The CSV file must include a header and at least one student.");
  }
  if (records.length - 1 > MAX_STUDENT_ROWS) {
    throw new StudentCsvParseError("Import up to 1,000 students at a time.");
  }

  const headers = records[0].map(normalizeHeader);
  const columns = {} as Record<keyof CsvStudentRow, number>;

  for (const field of Object.keys(headerAliases) as Array<keyof CsvStudentRow>) {
    const index = headers.findIndex((header) => headerAliases[field].includes(header));
    if (index < 0) {
      throw new StudentCsvParseError(`The CSV file is missing a required ${field} column.`);
    }
    columns[field] = index;
  }
  if (new Set(Object.values(columns)).size !== 3) {
    throw new StudentCsvParseError("Each required student field needs its own CSV column.");
  }

  return records.slice(1).map((record, index) => {
    if (record.length !== headers.length) {
      throw new StudentCsvParseError(
        `CSV row ${index + 2} has ${record.length} columns; expected ${headers.length}.`
      );
    }
    return {
      studentNumber: record[columns.studentNumber].trim(),
      firstName: record[columns.firstName].trim(),
      lastName: record[columns.lastName].trim()
    };
  });
}

function normalizeHeader(value: string): string {
  return value.normalize("NFKC").trim().toLocaleLowerCase("ar");
}

function detectDelimiter(text: string): string {
  const header = text.split(/\r?\n/, 1)[0] ?? "";
  const candidates = [",", ";", "\t"];
  const counts = candidates.map((delimiter) => {
    let quoted = false;
    let count = 0;
    for (let index = 0; index < header.length; index += 1) {
      const character = header[index];
      if (character === '"') {
        if (quoted && header[index + 1] === '"') index += 1;
        else quoted = !quoted;
      } else if (!quoted && character === delimiter) {
        count += 1;
      }
    }
    return count;
  });
  const best = Math.max(...counts);
  if (best === 0) {
    throw new StudentCsvParseError("Could not detect a CSV delimiter in the header.");
  }
  return candidates[counts.indexOf(best)];
}

function parseRecords(text: string, delimiter: string): string[][] {
  const records: string[][] = [];
  let record: string[] = [];
  let field = "";
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];

    if (quoted) {
      if (character === '"' && text[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        field += character;
      }
      continue;
    }

    if (character === '"') {
      if (field.length !== 0) {
        throw new StudentCsvParseError("A quoted CSV field must start with a quote.");
      }
      quoted = true;
    } else if (character === delimiter) {
      record.push(field);
      field = "";
    } else if (character === "\n" || character === "\r") {
      if (character === "\r" && text[index + 1] === "\n") index += 1;
      record.push(field);
      records.push(record);
      record = [];
      field = "";
    } else {
      field += character;
    }
  }

  if (quoted) throw new StudentCsvParseError("The CSV file contains an unclosed quoted field.");
  if (field.length > 0 || record.length > 0) {
    record.push(field);
    records.push(record);
  }
  return records;
}
