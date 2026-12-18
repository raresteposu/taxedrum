const SHEET_NAME = "Leaduri";
const HEADERS = [
  "Data", "Nume", "Telefon", "Email", "Disponibilitate",
  "Mesaj", "Sursă", "Statut", "Apelat", "Note", "Arhivat",
];
const STATUSES = ["Nou", "Fără răspuns", "De sunat din nou", "Interesat", "Neinteresat", "Client"];
const LAST_ROW = 2000;

function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(SHEET_NAME);

  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
  }
  sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight("bold");
  sheet.setFrozenRows(1);

  const status = SpreadsheetApp.newDataValidation()
    .requireValueInList(STATUSES, true)
    .setAllowInvalid(false)
    .build();
  sheet.getRange(2, 8, LAST_ROW, 1).setDataValidation(status);

  sheet.getRange(2, 9, LAST_ROW, 1).insertCheckboxes();
  sheet.getRange(2, 11, LAST_ROW, 1).insertCheckboxes();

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
      sheet.appendRow([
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
      ]);
    } finally {
      lock.releaseLock();
    }
    return json({ ok: true });
  } catch (err) {
    return json({ ok: false, error: String(err) });
  }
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
