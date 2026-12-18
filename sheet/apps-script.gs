const SHEET_NAME = "Leaduri";
const HEADERS = [
  "Data", "Nume", "Telefon", "Email", "Disponibilitate",
  "Mesaj", "Sursă", "Statut", "Apelat", "Note", "Arhivat",
];
const STATUSES = ["Nou", "Fără răspuns", "De sunat din nou", "Interesat", "Neinteresat", "Client"];
const STATUS_COL = 8;
const CALLED_COL = 9;
const ARCHIVED_COL = 11;

function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(SHEET_NAME);

  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
  }
  sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight("bold");
  sheet.setFrozenRows(1);

  const last = cleanup(sheet);
  if (last > 1) {
    sheet.getRange(2, STATUS_COL, last - 1, 1).setDataValidation(statusRule());
  }

  sheet.setColumnWidth(1, 140);
  sheet.setColumnWidth(2, 160);
  sheet.setColumnWidth(3, 130);
  sheet.setColumnWidth(4, 200);
  sheet.setColumnWidth(5, 130);
  sheet.setColumnWidth(6, 320);
  sheet.setColumnWidth(7, 180);
  sheet.setColumnWidth(8, 150);
  sheet.setColumnWidth(9, 80);
  sheet.setColumnWidth(10, 260);
  sheet.setColumnWidth(11, 90);
  sheet.getRange("F:F").setWrap(true);
}

// Moves all leads to a compact block right under the header and clears the rest.
function cleanup(sheet) {
  const max = sheet.getMaxRows();
  if (max < 2) return 1;
  const values = sheet.getRange(2, 1, max - 1, HEADERS.length).getValues();
  const data = values.filter((row) => row.some((v) => v !== "" && v !== false));
  const last = 1 + data.length;

  if (data.length) {
    sheet.getRange(2, 1, data.length, HEADERS.length).setValues(data);
    sheet.getRange(2, CALLED_COL, data.length, 1).insertCheckboxes();
    sheet.getRange(2, ARCHIVED_COL, data.length, 1).insertCheckboxes();
  }
  if (max > last) {
    const range = sheet.getRange(last + 1, 1, max - last, HEADERS.length);
    range.clearContent();
    range.clearDataValidations();
  }
  return last;
}

function doGet(e) {
  try {
    const token = PropertiesService.getScriptProperties().getProperty("TOKEN");
    const given = e && e.parameter ? e.parameter.token : "";
    if (!token || given !== token) {
      return json({ ok: false, error: "unauthorized" });
    }
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    if (!ss) return json({ ok: false, error: "no bound spreadsheet" });
    const sheet = ss.getSheetByName(SHEET_NAME);
    const out = { ok: true, url: ss.getUrl(), sheets: ss.getSheets().map((s) => s.getName()) };
    if (!sheet) return json({ ...out, sheet: null });
    const lastRow = sheet.getLastRow();
    const start = Math.max(1, lastRow - 14);
    const rows = lastRow > 0
      ? sheet.getRange(start, 1, lastRow - start + 1, HEADERS.length).getValues()
      : [];
    return json({
      ...out,
      sheet: SHEET_NAME,
      lastRow,
      nextRow: nextRow(sheet),
      maxRows: sheet.getMaxRows(),
      rowsStart: start,
      rows,
    });
  } catch (err) {
    return json({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  try {
    const token = PropertiesService.getScriptProperties().getProperty("TOKEN");
    const data = JSON.parse(e.postData.contents);
    if (!token || data.token !== token) {
      return json({ ok: false, error: "unauthorized" });
    }

    const rawDate = data.date ? new Date(data.date) : new Date();
    const date = isNaN(rawDate.getTime())
      ? String(data.date || "")
      : Utilities.formatDate(rawDate, "Europe/Bucharest", "yyyy-MM-dd HH:mm");

    const lock = LockService.getScriptLock();
    lock.waitLock(30000);
    try {
      const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
      if (!sheet) throw new Error("missing sheet " + SHEET_NAME);
      const row = nextRow(sheet);
      sheet.getRange(row, 1, 1, HEADERS.length).setValues([[
        date,
        clean(data.name),
        clean(data.phone),
        clean(data.email),
        clean(data.availability),
        clean(data.message),
        clean(data.source),
        STATUSES[0],
        false,
        "",
        false,
      ]]);
      sheet.getRange(row, STATUS_COL).setDataValidation(statusRule());
      sheet.getRange(row, CALLED_COL).insertCheckboxes();
      sheet.getRange(row, ARCHIVED_COL).insertCheckboxes();
      return json({ ok: true, row, url: SpreadsheetApp.getActiveSpreadsheet().getUrl() });
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    return json({ ok: false, error: String(err) });
  }
}

// Last row with any real content (ignores checkbox false on empty rows).
function lastDataRow(sheet) {
  const values = sheet.getRange(1, 1, sheet.getMaxRows(), HEADERS.length).getValues();
  for (let i = values.length - 1; i >= 0; i--) {
    if (values[i].some((v) => v !== "" && v !== false)) return i + 1;
  }
  return 1;
}

function nextRow(sheet) {
  return lastDataRow(sheet) + 1;
}

function statusRule() {
  return SpreadsheetApp.newDataValidation()
    .requireValueInList(STATUSES, true)
    .setAllowInvalid(false)
    .build();
}

function clean(value) {
  let s = String(value ?? "").trim();
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return s;
}

function json(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
