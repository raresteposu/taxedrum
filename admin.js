const STATUSES = ["Nou", "Fără răspuns", "De sunat din nou", "Interesat", "Neinteresat", "Client"];

const CSS = `
:root {
  color-scheme: light dark;
  --bg: #ffffff; --fg: #141414; --muted: #5a5a5a; --border: #d6d6d6; --accent: #1a4d7a;
}
@media (prefers-color-scheme: dark) {
  :root { --bg: #141414; --fg: #eaeaea; --muted: #a3a3a3; --border: #383838; --accent: #7fb2e5; }
}
* { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; }
body {
  margin: 0; background: var(--bg); color: var(--fg);
  font: 400 17px/1.55 system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif;
}
.wrap { max-width: 40rem; margin: 0 auto; padding: 1.25rem 1.25rem 3rem; }
header { padding-bottom: 0.75rem; border-bottom: 1px solid var(--border); }
header a { color: var(--fg); text-decoration: none; font-weight: 600; }
h1 { font-size: 1.35rem; font-weight: 600; margin: 1.25rem 0 0.75rem; }
ul.leads { list-style: none; padding: 0; margin: 0; }
ul.leads li { border-bottom: 1px solid var(--border); }
ul.leads a { display: block; padding: 0.85rem 0; color: var(--fg); text-decoration: none; }
ul.leads a:hover { color: var(--accent); }
ul.leads .name { font-weight: 600; }
ul.leads .meta { color: var(--muted); font-size: 0.9rem; }
dl { display: grid; grid-template-columns: auto 1fr; gap: 0.35rem 0.9rem; margin: 0 0 1.25rem; }
dt { color: var(--muted); font-size: 0.9rem; }
dd { margin: 0; overflow-wrap: anywhere; }
a.tel { color: var(--accent); }
form { display: grid; gap: 0.75rem; margin: 0 0 1.25rem; }
label { font-size: 0.95rem; }
input, select, textarea {
  width: 100%; font: inherit; font-size: 16px; color: var(--fg); background: var(--bg);
  border: 1px solid var(--border); border-radius: 5px; padding: 0.6rem 0.7rem;
}
textarea { min-height: 8rem; resize: vertical; }
button {
  font: inherit; font-size: 16px; border-radius: 5px; padding: 0.65rem 1rem;
  border: 1px solid var(--border); background: var(--bg); color: var(--fg); cursor: pointer;
}
button.primary { background: var(--accent); border-color: var(--accent); color: var(--bg); }
button.danger { color: #a4262c; }
.error { border: 1px solid #a4262c; color: #a4262c; border-radius: 5px; padding: 0.65rem 0.8rem; }
@media (prefers-color-scheme: dark) {
  button.danger { color: #f08a8f; }
  .error { border-color: #f08a8f; color: #f08a8f; }
}
p.empty { color: var(--muted); }
`;

function esc(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function page(title, body) {
  return `<!doctype html>
<html lang="ro">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<style>${CSS}</style>
</head>
<body><div class="wrap">
<header><a href="/admin">Taxedrum</a></header>
${body}
</div></body>
</html>`;
}

function html(body, status = 200) {
  return new Response(body, { status, headers: { "Content-Type": "text/html; charset=utf-8" } });
}

function redirect(path) {
  return new Response(null, { status: 303, headers: { Location: path } });
}

function sameString(a, b) {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

async function sessionToken(env) {
  const data = new TextEncoder().encode("taxedrum-admin:" + env.ADMIN_PASSWORD);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function cookieValue(request, name) {
  for (const part of (request.headers.get("cookie") ?? "").split(";")) {
    const [key, ...value] = part.trim().split("=");
    if (key === name) return value.join("=");
  }
  return "";
}

async function authorized(request, env) {
  if (!env.ADMIN_PASSWORD) return false;
  const token = cookieValue(request, "admin");
  return token !== "" && sameString(token, await sessionToken(env));
}

function loginPage(error, status = error ? 401 : 200) {
  const message = typeof error === "string" ? error : "Parolă greșită.";
  const body = `<h1>Parolă</h1>
${error ? `<p class="error">${esc(message)}</p>` : ""}
<form method="post" action="/admin/login">
<label for="password">Parolă</label>
<input id="password" name="password" type="password" autocomplete="current-password" required autofocus>
<button class="primary" type="submit">Intră</button>
</form>`;
  return html(page("Parolă", body), status);
}

async function login(request, env) {
  if (request.method === "GET") return loginPage(false);
  if (request.method !== "POST") return new Response("Method Not Allowed", { status: 405, headers: { Allow: "GET, POST" } });
  let form;
  try {
    form = await request.formData();
  } catch {
    return loginPage("Nu am putut citi formularul.", 400);
  }
  const password = String(form.get("password") ?? "");
  if (!env.ADMIN_PASSWORD || !sameString(password, env.ADMIN_PASSWORD)) return loginPage(true);
  const token = await sessionToken(env);
  return new Response(null, {
    status: 303,
    headers: {
      Location: "/admin",
      "Set-Cookie": `admin=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=31536000`,
    },
  });
}

function formatDate(iso) {
  return String(iso ?? "").slice(0, 16).replace("T", " ");
}

async function listPage(env) {
  const { results } = await env.DB.prepare(
    "SELECT id, created, name, phone, email, contact_method, status FROM leads ORDER BY id DESC"
  ).all();
  if (!results.length) {
    return html(page("Leaduri", `<h1>Leaduri</h1><p class="empty">Niciun lead.</p>`));
  }
  const items = results
    .map((lead) => {
      const label = lead.name || lead.phone || lead.email || `Lead #${lead.id}`;
      const contact = [lead.phone, lead.email].filter(Boolean).join(" · ");
      const statusLine = [lead.status, lead.contact_method, formatDate(lead.created)].filter(Boolean).join(" · ");
      return `<li><a href="/admin/lead?id=${lead.id}">
<span class="name">${esc(label)}</span>
<span class="meta">${esc(contact)}</span>
<span class="meta">${esc(statusLine)}</span>
</a></li>`;
    })
    .join("");
  return html(page("Leaduri", `<h1>Leaduri</h1><ul class="leads">${items}</ul>`));
}

async function leadPage(env, id) {
  const lead = await env.DB.prepare("SELECT * FROM leads WHERE id = ?").bind(id).first();
  if (!lead) return html(page("Lead", `<h1>Lead</h1><p class="empty">Nu există.</p>`), 404);

  const options = STATUSES.map(
    (s) => `<option${s === lead.status ? " selected" : ""}>${esc(s)}</option>`
  ).join("");

  const rows = [
    ["Data", esc(formatDate(lead.created))],
    ["Nume", lead.name && esc(lead.name)],
    ["Telefon", lead.phone && `<a class="tel" href="tel:${esc(lead.phone)}">${esc(lead.phone)}</a>`],
    ["Email", lead.email && `<a href="mailto:${esc(lead.email)}">${esc(lead.email)}</a>`],
    ["Metodă contact", lead.contact_method && esc(lead.contact_method)],
    ["Disponibilitate", lead.availability && esc(lead.availability)],
    ["Mesaj", lead.message && esc(lead.message)],
    ["Sursă", lead.source && esc(lead.source)],
  ]
    .filter(([, value]) => value)
    .map(([key, value]) => `<dt>${esc(key)}</dt><dd>${value}</dd>`)
    .join("");

  const body = `<h1>${esc(lead.name || lead.phone || lead.email || `Lead #${lead.id}`)}</h1>
<p><a href="/admin">← Toate leadurile</a></p>
<dl>${rows}</dl>
<form method="post" action="/admin/lead">
<input type="hidden" name="id" value="${lead.id}">
<label for="status">Status</label>
<select id="status" name="status">${options}</select>
<label for="notes">Note</label>
<textarea id="notes" name="notes" maxlength="5000">${esc(lead.notes)}</textarea>
<button class="primary" type="submit">Salvează</button>
</form>
<form method="post" action="/admin/lead" onsubmit="return confirm('Ștergi leadul?')">
<input type="hidden" name="id" value="${lead.id}">
<input type="hidden" name="action" value="delete">
<button class="danger" type="submit">Șterge</button>
</form>`;

  return html(page("Lead", body));
}

export async function handleAdmin(request, env) {
  try {
    const url = new URL(request.url);

    if (url.pathname === "/admin/login") return await login(request, env);

    if (!(await authorized(request, env))) {
      return new Response(null, { status: 303, headers: { Location: "/admin/login" } });
    }

    if (url.pathname === "/admin" && request.method === "GET") return await listPage(env);

    if (url.pathname === "/admin/lead") {
      if (request.method === "GET") {
        const id = Number(url.searchParams.get("id"));
        if (!Number.isInteger(id) || id < 1) return html(page("Lead", `<p class="empty">Nu există.</p>`), 404);
        return await leadPage(env, id);
      }
      if (request.method === "POST") {
        let form;
        try {
          form = await request.formData();
        } catch {
          return html(page("Eroare", `<h1>Eroare</h1><p class="error">Nu am putut citi formularul.</p>`), 400);
        }
        const id = Number(form.get("id"));
        if (!Number.isInteger(id) || id < 1) return redirect("/admin");
        if (form.get("action") === "delete") {
          await env.DB.prepare("DELETE FROM leads WHERE id = ?").bind(id).run();
          return redirect("/admin");
        }
        const status = String(form.get("status") ?? "");
        const notes = String(form.get("notes") ?? "").trim().slice(0, 5000);
        if (!STATUSES.includes(status)) return redirect(`/admin/lead?id=${id}`);
        await env.DB.prepare("UPDATE leads SET status = ?, notes = ? WHERE id = ?").bind(status, notes, id).run();
        return redirect(`/admin/lead?id=${id}`);
      }
      return new Response("Method Not Allowed", { status: 405, headers: { Allow: "GET, POST" } });
    }

    return html(page("Lead", `<p class="empty">Nu există.</p>`), 404);
  } catch (err) {
    console.error("Admin error:", err);
    return html(page("Eroare", `<h1>Eroare</h1><p class="error">A apărut o eroare de server. Încearcă din nou.</p>`), 500);
  }
}
