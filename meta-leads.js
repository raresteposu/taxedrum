import { MAX, DEFAULT_PHONE_PREFIX, validatePhone } from "./validation.js";

// Shared helpers for ingesting Facebook Instant Form leads via both
// POST /api/meta-lead (Make.com EU webhook) and POST /admin/import (CSV backup).
//
// We intentionally do not run validateLead() here because website-specific checks
// (consent checkbox flag, strict hour dropdown values) could drop a real paid lead
// that a user already submitted on Facebook.

export const MAX_CSV_BYTES = 2 * 1024 * 1024;
export const MAX_CSV_ROWS = 1000;

// Constant-time string comparison for admin cookies and webhook secrets.
export function sameString(a, b) {
  const x = new TextEncoder().encode(String(a ?? ""));
  const y = new TextEncoder().encode(String(b ?? ""));
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  }
  return diff === 0;
}

function stripDiacritics(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function normalizeKey(key) {
  return stripDiacritics(key)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function cleanText(value) {
  return String(value ?? "").replace(/\r\n/g, "\n").trim();
}

// Meta CSV exports prefix some values so spreadsheets do not corrupt them:
// "l:12345" for lead IDs, "p:+40712345678" for phone numbers.
function stripMetaPrefix(value, prefix) {
  const raw = cleanText(value);
  return raw.toLowerCase().startsWith(prefix) ? raw.slice(prefix.length).trim() : raw;
}

// Turn Meta multiple-choice slugs (for example "luni-vineri_08:00-13:00") into readable text
// while keeping already-readable Romanian labels untouched.
function cleanChoiceValue(value) {
  const raw = cleanText(value);
  if (!raw) return "";
  if (raw.includes("_") && !raw.includes(" ")) {
    return raw.replace(/_/g, " ").replace(/\s+/g, " ").trim();
  }
  return raw;
}

function normalizeCreated(rawValue) {
  const raw = cleanText(rawValue);
  if (!raw) return new Date().toISOString();
  if (/^\d+$/.test(raw)) {
    const n = Number(raw);
    const ms = raw.length <= 10 ? n * 1000 : n;
    const d = new Date(ms);
    if (!Number.isNaN(d.getTime())) return d.toISOString();
  }
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  return new Date().toISOString();
}

function normalizeMetaPhone(rawValue) {
  const raw = stripMetaPrefix(rawValue, "p:");
  if (!raw) return "";
  const checked = validatePhone(DEFAULT_PHONE_PREFIX, raw);
  if (checked.ok) return checked.value;
  // Keep raw text rather than dropping a real inquiry with an unusual format.
  return raw.slice(0, MAX.phone);
}

function normalizeContactMethod(rawValue) {
  const key = normalizeKey(rawValue);
  if (!key) return "";
  if (key.includes("telefon") || key.includes("phone") || key.includes("call") || key === "tel") {
    return "Telefon";
  }
  if (
    key.includes("mesaj") ||
    key.includes("whatsapp") ||
    key.includes("sms") ||
    key.includes("message") ||
    key.includes("chat")
  ) {
    return "Mesaje";
  }
  if (key.includes("email") || key.includes("mail")) {
    return "Email";
  }
  return cleanChoiceValue(rawValue).slice(0, 40);
}

function normalizeAvailability(rawValue, contactMethod) {
  // Mirror site/index.html: call window is only relevant when contact method is Telefon.
  if (contactMethod !== "Telefon") return "";
  const cleaned = cleanChoiceValue(rawValue);
  if (!cleaned) return "";
  const key = normalizeKey(cleaned);
  if (key === "oricand" || key === "anytime") return "";
  return cleaned.slice(0, MAX.availability);
}

// Flatten optional Graph API field_data array into a plain key -> string map.
function flattenPayload(payload) {
  const flat = Object.create(null);
  const add = (key, val) => {
    if (key == null) return;
    const norm = normalizeKey(key);
    if (!norm) return;
    const text = Array.isArray(val) ? cleanText(val[0]) : cleanText(val);
    if (text !== "" || !(norm in flat)) {
      flat[norm] = text;
    }
  };

  if (payload && typeof payload === "object") {
    if (Array.isArray(payload.field_data)) {
      for (const item of payload.field_data) {
        if (item && typeof item === "object") {
          add(item.name, item.values);
        }
      }
    }
    for (const [key, val] of Object.entries(payload)) {
      if (key === "field_data") continue;
      if (val !== null && typeof val === "object" && !Array.isArray(val)) continue;
      add(key, val);
    }
  }
  return flat;
}

function pickFirst(flat, candidates) {
  for (const candidate of candidates) {
    const k = normalizeKey(candidate);
    if (flat[k]) return flat[k];
  }
  return "";
}

function pickBySubstring(flat, fragments) {
  for (const [key, val] of Object.entries(flat)) {
    if (!val) continue;
    if (fragments.every((frag) => key.includes(frag))) {
      return val;
    }
  }
  return "";
}

function buildSource({ platform, adName, leadId }) {
  const platKey = normalizeKey(platform);
  const channel = platKey === "ig" || platKey.includes("instagram") ? "instagram" : "facebook";
  const parts = [channel];
  const cleanAd = cleanText(adName).replace(/\|/g, "/");
  if (cleanAd) parts.push(`ad=${cleanAd}`);
  if (leadId) parts.push(`id=${leadId}`);
  return parts.join(" | ").slice(0, MAX.source);
}

// Convert a JSON payload (from Make.com) or CSV row object into a leads table record.
// Returns null if the row has no usable contact info at all.
export function normalizeMetaLead(rawPayload) {
  const flat = flattenPayload(rawPayload);

  const rawLeadId = pickFirst(flat, ["lead_id", "leadgen_id", "id"]);
  const leadId = stripMetaPrefix(rawLeadId, "l:").replace(/\s+/g, "").slice(0, 120);
  const externalId = leadId ? `meta:${leadId}` : null;

  const created = normalizeCreated(pickFirst(flat, ["created_time", "created", "data"]));

  let name = pickFirst(flat, ["full_name", "name", "nume"]);
  if (!name) {
    const first = pickFirst(flat, ["first_name", "prenume"]);
    const last = pickFirst(flat, ["last_name", "nume de familie"]);
    name = cleanText(`${first} ${last}`);
  }
  name = name.slice(0, MAX.name);

  const phone = normalizeMetaPhone(pickFirst(flat, ["phone_number", "phone", "telefon"]));
  const email = pickFirst(flat, ["email", "email_address", "adresa de email"]).slice(0, MAX.email);

  if (!name && !phone && !email) {
    return null;
  }

  const rawMethod =
    pickFirst(flat, ["contact_method", "cum doresti sa fii contactat", "metoda contact"]) ||
    pickBySubstring(flat, ["contact"]);
  const contactMethod = normalizeContactMethod(rawMethod);

  const rawAvailability =
    pickFirst(flat, ["availability", "cand te putem suna", "cand poti fi contactat", "disponibilitate"]) ||
    pickBySubstring(flat, ["cand", "suna"]) ||
    pickBySubstring(flat, ["interval"]);
  const availability = normalizeAvailability(rawAvailability, contactMethod);

  const vehicles =
    cleanChoiceValue(pickFirst(flat, ["vehicle_type", "vehicles", "ce vehicule ai", "tip vehicule"])) ||
    cleanChoiceValue(pickBySubstring(flat, ["ce", "vehicul"]));
  const fleetSize =
    cleanChoiceValue(pickFirst(flat, ["fleet_size", "cate vehicule ai in flota", "cate vehicule ai", "nr vehicule"])) ||
    cleanChoiceValue(pickBySubstring(flat, ["cate", "vehicul"]));
  const routes =
    cleanChoiceValue(pickFirst(flat, ["routes", "pe ce rute mergi", "rute"])) ||
    cleanChoiceValue(pickBySubstring(flat, ["rute"]));
  const extraMessage = pickFirst(flat, ["message", "mesaj", "notes_from_form"]);

  const messageLines = [];
  if (vehicles) messageLines.push(`Vehicule: ${vehicles}`);
  if (fleetSize) messageLines.push(`Flotă: ${fleetSize}`);
  if (routes) messageLines.push(`Rute: ${routes}`);
  if (extraMessage) messageLines.push(extraMessage);
  const message = messageLines.join("\n").slice(0, MAX.message);

  const platform = pickFirst(flat, ["platform", "channel"]);
  const adName = pickFirst(flat, ["ad_name", "adset_name", "campaign_name"]);
  const source = buildSource({ platform, adName, leadId });

  return {
    external_id: externalId,
    created,
    name: name || "Lead Facebook",
    phone,
    email,
    contact_method: contactMethod,
    availability,
    message,
    source,
  };
}

// Insert a normalized lead while atomically ignoring duplicate external_id rows.
export async function insertMetaLead(db, lead) {
  const res = await db
    .prepare(
      "INSERT OR IGNORE INTO leads (created, name, phone, email, contact_method, availability, message, source, external_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
    )
    .bind(
      lead.created,
      lead.name,
      lead.phone,
      lead.email,
      lead.contact_method,
      lead.availability,
      lead.message,
      lead.source,
      lead.external_id
    )
    .run();

  const changes = Number(res?.meta?.changes ?? 0);
  if (changes === 0 && lead.external_id) {
    return { inserted: false, duplicate: true, id: null };
  }
  return { inserted: true, duplicate: false, id: res?.meta?.last_row_id ?? null };
}

// Minimal RFC 4180 CSV parser supporting UTF-8 BOM, quoted fields, escaped quotes,
// embedded newlines, and comma or tab delimiters (some Excel exports save tabs).
export function parseMetaCsv(rawText) {
  const text = String(rawText ?? "").replace(/^\uFEFF/, "");
  if (!text.trim()) return [];

  // Detect delimiter from the first header line outside quotes.
  let commaCount = 0;
  let tabCount = 0;
  let inQuotesHeader = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') inQuotesHeader = !inQuotesHeader;
    else if (!inQuotesHeader && (ch === "\n" || ch === "\r")) break;
    else if (!inQuotesHeader && ch === ",") commaCount++;
    else if (!inQuotesHeader && ch === "\t") tabCount++;
  }
  const delimiter = tabCount > commaCount ? "\t" : ",";

  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field);
      field = "";
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      if (row.some((cell) => cell.trim() !== "")) rows.push(row);
      row = [];
    } else {
      field += ch;
    }
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    if (row.some((cell) => cell.trim() !== "")) rows.push(row);
  }

  if (rows.length < 2) return [];
  const headers = rows[0].map((h) => h.trim());
  const dataRows = rows.slice(1, MAX_CSV_ROWS + 1);

  return dataRows.map((cells) => {
    const obj = Object.create(null);
    for (let i = 0; i < headers.length; i++) {
      if (headers[i]) obj[headers[i]] = cells[i] ?? "";
    }
    return obj;
  });
}
