import { handleAdmin } from "./admin.js";
import { validateLead, MAX } from "./validation.js";
import { sameString, normalizeMetaLead, insertMetaLead } from "./meta-leads.js";

const SOURCE_KEYS = ["utm_source", "utm_medium", "utm_campaign", "gclid", "fbclid"];

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const isWww = url.hostname === "www.taxedrum.com";
    if (url.protocol === "http:" || isWww) {
      url.protocol = "https:";
      if (isWww) url.hostname = "taxedrum.com";
      return Response.redirect(url.toString(), 301);
    }
    if (url.pathname === "/admin" || url.pathname.startsWith("/admin/")) {
      return handleAdmin(request, env);
    }
    if (url.pathname === "/api/lead") {
      if (request.method !== "POST") {
        if (prefersJson(request)) {
          return json({ ok: false, message: "Metoda nu este permisă." }, 405, { Allow: "POST" });
        }
        return new Response("Method Not Allowed", { status: 405, headers: { Allow: "POST" } });
      }
      return handleLead(request, env);
    }
    if (url.pathname === "/api/meta-lead") {
      if (request.method !== "POST") {
        return json({ ok: false, message: "Metoda nu este permisă." }, 405, { Allow: "POST" });
      }
      return handleMetaLead(request, env);
    }
    if (url.pathname.startsWith("/api/")) {
      return json({ ok: false, message: "Ruta nu există." }, 404);
    }
    const response = await env.ASSETS.fetch(request);
    const headers = new Headers(response.headers);
    headers.set("Strict-Transport-Security", "max-age=31536000");
    headers.set("X-Content-Type-Options", "nosniff");
    return new Response(response.body, { status: response.status, headers });
  },
};

function prefersJson(request) {
  return (request.headers.get("accept") ?? "").includes("application/json");
}

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}

function redirect303(base, path) {
  return new Response(null, { status: 303, headers: { Location: new URL(path, base).toString() } });
}

function sourceFromReferer(request) {
  try {
    const ref = new URL(request.headers.get("referer") ?? "");
    return SOURCE_KEYS
      .filter((k) => ref.searchParams.has(k))
      .map((k) => `${k}=${ref.searchParams.get(k)}`)
      .join("&")
      .slice(0, MAX.source);
  } catch {
    return "";
  }
}

async function handleLead(request, env) {
  const base = new URL(request.url);
  const wantJson = prefersJson(request);
  const failRedirect = (code) => redirect303(base, `/?eroare=${code}#contact`);
  const succeed = () =>
    wantJson ? json({ ok: true, redirect: "/merci" }) : redirect303(base, "/merci");

  let form;
  try {
    form = await request.formData();
  } catch {
    return wantJson
      ? json({ ok: false, message: "Nu am putut citi datele formularului. Încearcă din nou." }, 400)
      : failRedirect(1);
  }

  const raw = (key) => String(form.get(key) ?? "");

  // Honeypot filled -> pretend success, drop data.
  if (raw("website").trim()) {
    return succeed();
  }

  const result = validateLead({
    name: raw("name"),
    phone_prefix: raw("phone_prefix"),
    phone: raw("phone"),
    email: raw("email"),
    contact_method: raw("contact_method"),
    availability_mode: raw("availability_mode"),
    availability_days: raw("availability_days"),
    availability_from: raw("availability_from"),
    availability_to: raw("availability_to"),
    message: raw("message"),
    consent: raw("consent"),
  });

  if (!result.ok) {
    return wantJson
      ? json({ ok: false, message: result.summary, errors: result.errors }, 400)
      : failRedirect(1);
  }

  const serverErrorMessage =
    "Nu am putut salva solicitarea acum. Datele tale au rămas în formular. Încearcă din nou sau sună-ne.";

  if (!env.DB) {
    console.error("Lead insert failed: missing DB binding");
    return wantJson ? json({ ok: false, message: serverErrorMessage }, 503) : failRedirect(2);
  }

  const { lead } = result;
  try {
    await env.DB.prepare(
      "INSERT INTO leads (created, name, phone, email, contact_method, availability, message, source) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
    )
      .bind(
        new Date().toISOString(),
        lead.name,
        lead.phone,
        lead.email,
        lead.contact_method,
        lead.availability,
        lead.message,
        sourceFromReferer(request)
      )
      .run();
  } catch (err) {
    console.error("Lead insert failed:", err);
    return wantJson ? json({ ok: false, message: serverErrorMessage }, 503) : failRedirect(2);
  }

  return succeed();
}

// Webhook endpoint for Facebook Instant Form leads sent by Make.com (EU server).
// Protected by header "X-Meta-Lead-Secret" matching the Cloudflare secret META_LEAD_SECRET.
//
// Make.com HTTP module JSON body template:
// {
//   "lead_id": "{{1.lead_id}}",
//   "created_time": "{{1.created_time}}",
//   "ad_name": "{{1.ad_name}}",
//   "platform": "facebook",
//   "full_name": "{{1.full_name}}",
//   "phone_number": "{{1.phone_number}}",
//   "email": "{{1.email}}",
//   "vehicle_type": "{{1.ce_vehicule_ai}}",
//   "fleet_size": "{{1.cate_vehicule_ai_in_flota}}",
//   "routes": "{{1.pe_ce_rute_mergi}}",
//   "contact_method": "{{1.cum_doresti_sa_fii_contactat}}",
//   "availability": "{{1.cand_te_putem_suna}}"
// }
async function handleMetaLead(request, env) {
  const secret = env.META_LEAD_SECRET ?? "";
  const provided = request.headers.get("x-meta-lead-secret") ?? "";
  if (!secret || !sameString(provided, secret)) {
    return json({ ok: false, message: "Autorizare invalidă." }, 401);
  }

  let payload;
  try {
    payload = await request.json();
  } catch {
    return json({ ok: false, message: "Corp JSON invalid." }, 400);
  }

  const lead = normalizeMetaLead(payload);
  if (!lead) {
    return json({ ok: false, message: "Lipsesc datele de contact." }, 400);
  }

  if (!env.DB) {
    console.error("Meta lead insert failed: missing DB binding");
    return json({ ok: false, message: "Baza de date nu este disponibilă." }, 503);
  }

  try {
    const result = await insertMetaLead(env.DB, lead);
    // Return 200 on duplicates too so Make.com treats retries as succeeded.
    return json({ ok: true, id: result.id, duplicate: result.duplicate }, 200);
  } catch (err) {
    console.error("Meta lead insert failed:", err);
    return json({ ok: false, message: "Nu am putut salva leadul." }, 503);
  }
}
