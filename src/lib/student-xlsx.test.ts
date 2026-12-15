import { describe, expect, it } from "vitest";
import { strToU8, zipSync } from "fflate";
import { parseStudentCsv } from "./student-csv";
import { parseStudentXlsx, StudentXlsxParseError } from "./student-xlsx";

function workbook(sheetXml: string) {
  return zipSync({
    "xl/workbook.xml": strToU8('<workbook xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Students" sheetId="1" r:id="rId1"/></sheets></workbook>'),
    "xl/_rels/workbook.xml.rels": strToU8('<Relationships><Relationship Id="rId1" Target="worksheets/data.xml"/></Relationships>'),
    "xl/sharedStrings.xml": strToU8('<sst><si><t>Student number</t></si><si><t>First name</t></si><si><t>Last name</t></si><si><t>S-100</t></si><si><t>Lina</t></si><si><t>Hassan</t></si></sst>'),
    "xl/worksheets/data.xml": strToU8(sheetXml)
  });
}

describe("student Excel import parsing", () => {
  it("reads the first worksheet and feeds the existing CSV validator", () => {
    const bytes = workbook('<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c></row><row r="2"><c r="A2" t="s"><v>3</v></c><c r="B2" t="s"><v>4</v></c><c r="C2" t="s"><v>5</v></c></row></sheetData></worksheet>');
    const rows = parseStudentCsv(parseStudentXlsx(bytes));
    expect(rows).toEqual([{ studentNumber: "S-100", firstName: "Lina", lastName: "Hassan" }]);
  });

  it("rejects formula cells instead of trusting cached results", () => {
    const bytes = workbook('<worksheet><sheetData><row r="1"><c r="A1"><f>1+1</f><v>2</v></c></row><row r="2"><c r="A2"><v>2</v></c></row></sheetData></worksheet>');
    expect(() => parseStudentXlsx(bytes)).toThrow(StudentXlsxParseError);
  });

  it("rejects files above the compressed size limit", () => {
    expect(() => parseStudentXlsx(new Uint8Array(2 * 1024 * 1024 + 1))).toThrow(/2 MB/);
  });
});
