import { handleAdmin } from "./admin.js";

const MAX = { name: 100, phone: 30, email: 200, availability: 30, message: 1000, source: 300 };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[0-9+\s().-]{6,}$/;
const SOURCE_KEYS = ["utm_source", "utm_medium", "utm_campaign", "gclid", "fbclid"];

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.protocol === "http:") {
      url.protocol = "https:";
      return Response.redirect(url.toString(), 301);
    }
    if (url.pathname === "/admin" || url.pathname.startsWith("/admin/")) {
      return handleAdmin(request, env);
    }
    if (url.pathname === "/api/lead") {
      if (request.method !== "POST") {
        return new Response("Method Not Allowed", { status: 405, headers: { Allow: "POST" } });
      }
      return handleLead(request, env);
    }
    const response = await env.ASSETS.fetch(request);
    const headers = new Headers(response.headers);
    headers.set("Strict-Transport-Security", "max-age=31536000");
    return new Response(response.body, { status: response.status, headers });
  },
};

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
  const fail = (code) => redirect303(base, `/?eroare=${code}#contact`);

  let form;
  try {
    form = await request.formData();
  } catch {
    return fail(1);
  }

  const field = (key, max) => String(form.get(key) ?? "").trim().slice(0, max);

  // Honeypot filled -> pretend success, drop data.
  if (field("website", 100)) {
    return redirect303(base, "/merci");
  }

  const lead = {
    name: field("name", MAX.name),
    phone: field("phone", MAX.phone),
    email: field("email", MAX.email),
    availability: field("availability", MAX.availability),
    message: field("message", MAX.message),
  };

  if (!lead.phone && !lead.email) return fail(1);
  if (lead.email && !EMAIL_RE.test(lead.email)) return fail(1);
  if (lead.phone && !PHONE_RE.test(lead.phone)) return fail(1);
  if (field("consent", 10) !== "1") return fail(1);

  if (!env.DB) return fail(2);

  try {
    await env.DB.prepare(
      "INSERT INTO leads (created, name, phone, email, availability, message, source) VALUES (?, ?, ?, ?, ?, ?, ?)"
    )
      .bind(
        new Date().toISOString(),
        lead.name,
        lead.phone,
        lead.email,
        lead.availability,
        lead.message,
        sourceFromReferer(request)
      )
      .run();
  } catch {
    return fail(2);
  }

  return redirect303(base, "/merci");
}
