import {
  sameString,
  MAX_CSV_BYTES,
  normalizeMetaLead,
  insertMetaLead,
  parseMetaCsv,
} from "./meta-leads.js";

const STATUSES = ["Nou", "Fără răspuns", "De sunat din nou", "Interesat", "Neinteresat", "Client"];

const CSS = `
:root {
  color-scheme: light dark;
  --bg: #ffffff;
  --surface: #f5f5f2;
  --fg: #14181f;
  --muted: #4e5663;
  --rule: #d4d6d1;
  --border: #767e8b;
  --accent: #005293;
  --accent-hover: #003f73;
  --accent-tint: #eef4fa;
  --danger: #b42318;
  --danger-bg: #fef3f2;
  --danger-border: #d92d20;
  --ok: #0f5a36;
  --ok-bg: #eef7f2;
  --ok-border: #1e7a4d;
  --ease-out: cubic-bezier(0.23, 1, 0.32, 1);
}
@media (prefers-color-scheme: dark) {
  :root {
    --bg: #0f1620;
    --surface: #172130;
    --fg: #edf1f5;
    --muted: #a9b4c2;
    --rule: #2a3647;
    --border: #6c7a8e;
    --accent: #7ab3e8;
    --accent-hover: #9bc6ee;
    --accent-tint: #172a40;
    --danger: #f39590;
    --danger-bg: #2d1619;
    --danger-border: #e06c66;
    --ok: #7cd4a6;
    --ok-bg: #13281e;
    --ok-border: #3fa572;
  }
}
*, *::before, *::after { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; }
body {
  margin: 0;
  background: var(--bg);
  color: var(--fg);
  font: 400 16px/1.55 system-ui, -apple-system, "Segoe UI", "Helvetica Neue", Arial, sans-serif;
  font-variant-numeric: tabular-nums;
}
a, button, input, select, textarea {
  transition:
    background-color 140ms var(--ease-out),
    border-color 140ms var(--ease-out),
    color 140ms var(--ease-out);
}
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { transition-duration: 0.01ms !important; }
}
a { color: var(--accent); }
a:hover { color: var(--accent-hover); }
a:focus-visible, button:focus-visible, input:focus-visible, select:focus-visible, textarea:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
.skip-link {
  position: absolute;
  left: -9999px;
  top: 0;
  z-index: 100;
  background: var(--accent);
  color: var(--bg);
  padding: 0.65rem 1rem;
  text-decoration: none;
  font-weight: 700;
  font-size: 0.9rem;
}
.skip-link:focus-visible {
  left: 0;
  outline-offset: -2px;
}
.wrap { max-width: 44rem; margin: 0 auto; padding: 1.25rem 1.25rem 3rem; }
.admin-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem 1rem;
  padding-bottom: 0.75rem;
  border-bottom: 1px solid var(--rule);
}
.admin-header > * { min-width: 0; }
.admin-header a {
  display: inline-flex;
  align-items: center;
  min-height: 2.75rem;
  padding: 0.35rem 0;
  color: var(--fg);
  text-decoration: none;
  font-weight: 700;
  letter-spacing: 0.04em;
}
.admin-header a:hover { color: var(--accent); }
.logout-form { margin: 0; display: block; }
h1, h2 { text-wrap: balance; }
h1 { font-size: 1.4rem; font-weight: 700; margin: 1.25rem 0 0.75rem; letter-spacing: -0.02em; }
.back-link {
  display: inline-flex;
  align-items: center;
  min-height: 2.75rem;
  padding: 0.35rem 0;
  text-decoration: none;
  font-size: 0.94rem;
}
.back-link:hover { text-decoration: underline; }
.status-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin: 0 0 1rem;
}
.status-filters a {
  display: inline-flex;
  align-items: center;
  min-height: 2.75rem;
  padding: 0.45rem 0.7rem;
  border: 1px solid var(--border);
  border-radius: 3px;
  background: var(--bg);
  color: var(--fg);
  text-decoration: none;
  font-size: 0.9rem;
  user-select: none;
}
.status-filters a:hover {
  background: var(--surface);
  color: var(--fg);
}
.status-filters a[aria-current="page"] {
  border-color: var(--accent);
  background: var(--accent-tint);
  color: var(--accent);
  font-weight: 600;
}
ul.leads { list-style: none; padding: 0; margin: 0; border-top: 1px solid var(--rule); }
ul.leads li { border-bottom: 1px solid var(--rule); }
ul.leads a {
  display: block;
  min-height: 2.75rem;
  padding: 0.85rem 0;
  color: var(--fg);
  text-decoration: none;
}
ul.leads a:hover .name { color: var(--accent); text-decoration: underline; text-underline-offset: 3px; }
ul.leads .name, ul.leads .meta { display: block; overflow-wrap: anywhere; }
ul.leads .name { font-weight: 600; }
ul.leads .meta { color: var(--muted); font-size: 0.9rem; margin-top: 0.15rem; }
dl { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 0.65rem 1rem; align-items: baseline; margin: 0 0 1.25rem; }
dt { color: var(--muted); font-size: 0.9rem; }
dd { margin: 0; overflow-wrap: anywhere; }
dd a { display: inline-flex; align-items: center; min-height: 2.75rem; padding: 0.4rem 0; margin: -0.4rem 0; }
form { display: grid; gap: 0.75rem; margin: 0 0 1.25rem; }
label { font-size: 0.94rem; font-weight: 600; }
input, select, textarea {
  width: 100%;
  min-width: 0;
  font: inherit;
  font-size: 16px;
  color: var(--fg);
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 3px;
  padding: 0.6rem 0.75rem;
}
textarea { min-height: 8rem; resize: vertical; }
button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 2.75rem;
  font: inherit;
  font-size: 0.96rem;
  font-weight: 600;
  border-radius: 3px;
  padding: 0.6rem 1rem;
  border: 1px solid var(--border);
  background: var(--bg);
  color: var(--fg);
  cursor: pointer;
  user-select: none;
}
button:hover { background: var(--surface); }
button.primary {
  background: var(--accent);
  border-color: var(--accent);
  color: var(--bg);
}
button.primary:hover {
  background: var(--accent-hover);
  border-color: var(--accent-hover);
}
button.danger {
  color: var(--danger);
  border-color: var(--danger-border);
  background: var(--bg);
}
button.danger:hover {
  background: var(--danger-bg);
}
.error {
  border: 1px solid var(--danger-border);
  background: var(--danger-bg);
  color: var(--danger);
  border-radius: 3px;
  padding: 0.65rem 0.8rem;
  margin: 0 0 1rem;
  font-size: 0.94rem;
}
.notice {
  border: 1px solid var(--ok-border);
  background: var(--ok-bg);
  color: var(--ok);
  border-radius: 3px;
  padding: 0.65rem 0.8rem;
  margin: 0 0 1rem;
  font-size: 0.94rem;
}
p.empty { color: var(--muted); margin: 0 0 0.75rem; }
.import-box {
  margin-top: 2rem;
  padding-top: 1.25rem;
  border-top: 1px solid var(--rule);
}
.import-box h2 { font-size: 1.05rem; font-weight: 700; margin: 0 0 0.35rem; }
.import-hint { color: var(--muted); font-size: 0.9rem; margin: 0 0 0.75rem; }
.import-box input[type="file"] { padding: 0.45rem; font-size: 0.94rem; }
`;

function esc(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function page(title, body, { authenticated = false } = {}) {
  const logout = authenticated
    ? `<form class="logout-form" method="post" action="/admin/logout"><button type="submit">Ieșire</button></form>`
    : "";
  return `<!doctype html>
<html lang="ro">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<style>${CSS}</style>
</head>
<body>
<a class="skip-link" href="#main">Sari la conținut</a>
<div class="wrap">
<header class="admin-header"><a href="/admin">Taxedrum Admin</a>${logout}</header>
<main id="main">${body}</main>
</div>
</body>
</html>`;
}

function html(body, status = 200) {
  return new Response(body, { status, headers: { "Content-Type": "text/html; charset=utf-8" } });
}

function redirect(path) {
  return new Response(null, { status: 303, headers: { Location: path } });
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

async function sessionToken(env) {
  const data = new TextEncoder().encode("taxedrum-admin:" + env.ADMIN_PASSWORD);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function loginPage(error, status = error ? 401 : 200) {
  const message = typeof error === "string" ? error : "Parolă greșită.";
  const body = `<h1>Autentificare admin</h1>
${error ? `<p class="error" role="alert">${esc(message)}</p>` : ""}
<form method="post" action="/admin/login">
<label for="password">Parolă</label>
<input id="password" name="password" type="password" autocomplete="current-password" required autofocus>
<button class="primary" type="submit">Intră în admin</button>
</form>`;
  return html(page("Autentificare | Admin Taxedrum", body), status);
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

async function listPage(env, url) {
  const rawStatus = url.searchParams.get("status") ?? "";
  const activeStatus = STATUSES.includes(rawStatus) ? rawStatus : "";
  const deleted = url.searchParams.get("deleted") === "1";
  const importedRaw = url.searchParams.get("imported");
  const skippedRaw = url.searchParams.get("skipped");
  const importError = url.searchParams.get("import_error") ?? "";

  const { results: countRows } = await env.DB.prepare(
    "SELECT status, COUNT(*) AS count FROM leads GROUP BY status"
  ).all();
  const counts = Object.create(null);
  let totalCount = 0;
  for (const row of countRows) {
    const n = Number(row.count) || 0;
    counts[row.status] = n;
    totalCount += n;
  }

  const query = activeStatus
    ? env.DB.prepare(
        "SELECT id, created, name, phone, email, contact_method, status FROM leads WHERE status = ? ORDER BY id DESC"
      ).bind(activeStatus)
    : env.DB.prepare(
        "SELECT id, created, name, phone, email, contact_method, status FROM leads ORDER BY id DESC"
      );
  const { results } = await query.all();

  let notice = deleted ? `<p class="notice" role="status">Leadul a fost șters.</p>` : "";
  if (importedRaw !== null) {
    const imported = Math.max(0, Number(importedRaw) || 0);
    const skipped = Math.max(0, Number(skippedRaw) || 0);
    const suffix = skipped > 0 ? ` (${skipped} duplicate sau goale sărite)` : "";
    notice += `<p class="notice" role="status">Import finalizat: ${imported} leaduri noi${suffix}.</p>`;
  } else if (importError === "empty") {
    notice += `<p class="error" role="alert">Selectează un fișier CSV nevid.</p>`;
  } else if (importError === "size") {
    notice += `<p class="error" role="alert">Fișierul CSV depășește limita de 2 MB.</p>`;
  } else if (importError === "read") {
    notice += `<p class="error" role="alert">Nu am putut citi fișierul CSV încărcat.</p>`;
  }

  // Backup importer for UTF-8 CSV files downloaded from Facebook Leads Center.
  const importSection = `<section class="import-box" aria-labelledby="import-title">
<h2 id="import-title">Importă CSV Facebook</h2>
<p class="import-hint">Încarcă exportul CSV (UTF-8) din Meta Leads Center. Duplicatele sunt sărite automat.</p>
<form method="post" action="/admin/import" enctype="multipart/form-data">
<label for="csv">Fișier CSV</label>
<input id="csv" name="csv" type="file" accept=".csv,text/csv" required>
<button type="submit">Importă leaduri</button>
</form>
</section>`;

  const allCurrent = activeStatus === "" ? ` aria-current="page"` : "";
  const filterLinks = [
    `<a href="/admin"${allCurrent}>Toate (${totalCount})</a>`,
    ...STATUSES.map((s) => {
      const current = activeStatus === s ? ` aria-current="page"` : "";
      const count = counts[s] ?? 0;
      return `<a href="/admin?status=${encodeURIComponent(s)}"${current}>${esc(s)} (${count})</a>`;
    }),
  ].join("");
  const filters = `<nav class="status-filters" aria-label="Filtrează după status">${filterLinks}</nav>`;

  if (!results.length) {
    const emptyBody =
      totalCount === 0
        ? `<p class="empty">Niciun lead încă. Solicitările trimise prin formularul de pe site apar aici.</p><p><a class="back-link" href="/">Deschide pagina principală</a></p>`
        : `<p class="empty">Niciun lead cu statusul „${esc(activeStatus)}”.</p><p><a class="back-link" href="/admin">Vezi toate leadurile</a></p>`;
    return html(
      page("Leaduri | Admin Taxedrum", `<h1>Leaduri</h1>${notice}${filters}${emptyBody}${importSection}`, {
        authenticated: true,
      })
    );
  }

  const items = results
    .map((lead) => {
      const label = lead.name || lead.phone || lead.email || `Lead #${lead.id}`;
      const contact = [lead.phone, lead.email].filter(Boolean).join(" · ");
      const statusLine = [lead.status, lead.contact_method, formatDate(lead.created)]
        .filter(Boolean)
        .join(" · ");
      return `<li><a href="/admin/lead?id=${lead.id}">
<span class="name">${esc(label)}</span>
<span class="meta">${esc(contact)}</span>
<span class="meta">${esc(statusLine)}</span>
</a></li>`;
    })
    .join("");
  return html(
    page("Leaduri | Admin Taxedrum", `<h1>Leaduri</h1>${notice}${filters}<ul class="leads">${items}</ul>${importSection}`, {
      authenticated: true,
    })
  );
}

async function leadPage(env, id, url) {
  const lead = await env.DB.prepare("SELECT * FROM leads WHERE id = ?").bind(id).first();
  if (!lead) {
    return html(
      page(
        "Lead inexistent | Admin Taxedrum",
        `<h1>Lead inexistent</h1><p class="empty">Acest lead nu există sau a fost șters.</p><p><a class="back-link" href="/admin">Înapoi la toate leadurile</a></p>`,
        { authenticated: true }
      ),
      404
    );
  }

  const saved = url.searchParams.get("saved") === "1";
  const error = url.searchParams.get("error");
  const feedback = saved
    ? `<p class="notice" role="status">Modificările au fost salvate.</p>`
    : error === "status"
      ? `<p class="error" role="alert">Selectează un status valid.</p>`
      : "";

  const label = lead.name || lead.phone || lead.email || `Lead #${lead.id}`;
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

  const body = `<h1>${esc(label)}</h1>
<p><a class="back-link" href="/admin">Înapoi la toate leadurile</a></p>
${feedback}
<dl>${rows}</dl>
<form method="post" action="/admin/lead">
<input type="hidden" name="id" value="${lead.id}">
<label for="status">Status</label>
<select id="status" name="status">${options}</select>
<label for="notes">Note</label>
<textarea id="notes" name="notes" maxlength="5000">${esc(lead.notes)}</textarea>
<button class="primary" type="submit">Salvează modificările</button>
</form>
<form method="post" action="/admin/lead" onsubmit="return confirm('Ștergi leadul?')">
<input type="hidden" name="id" value="${lead.id}">
<input type="hidden" name="action" value="delete">
<button class="danger" type="submit">Șterge leadul</button>
</form>`;

  return html(page(`${label} | Admin Taxedrum`, body, { authenticated: true }));
}

export async function handleAdmin(request, env) {
  let isAuthed = false;
  try {
    const url = new URL(request.url);

    if (url.pathname === "/admin/login") return await login(request, env);

    isAuthed = await authorized(request, env);
    if (!isAuthed) {
      return new Response(null, { status: 303, headers: { Location: "/admin/login" } });
    }

    if (url.pathname === "/admin/logout") {
      if (request.method !== "POST") {
        return new Response("Method Not Allowed", { status: 405, headers: { Allow: "POST" } });
      }
      return new Response(null, {
        status: 303,
        headers: {
          Location: "/admin/login",
          "Set-Cookie": "admin=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0",
        },
      });
    }

    if (url.pathname === "/admin" && request.method === "GET") return await listPage(env, url);

    if (url.pathname === "/admin/import") {
      if (request.method !== "POST") {
        return new Response("Method Not Allowed", { status: 405, headers: { Allow: "POST" } });
      }
      let form;
      try {
        form = await request.formData();
      } catch {
        return redirect("/admin?import_error=read");
      }
      const file = form.get("csv");
      if (!file || typeof file === "string") {
        return redirect("/admin?import_error=empty");
      }
      if (file.size === 0) return redirect("/admin?import_error=empty");
      if (file.size > MAX_CSV_BYTES) return redirect("/admin?import_error=size");

      let text;
      try {
        text = await file.text();
      } catch {
        return redirect("/admin?import_error=read");
      }

      const rows = parseMetaCsv(text);
      if (!rows.length) return redirect("/admin?import_error=empty");

      let imported = 0;
      let skipped = 0;
      for (const row of rows) {
        const lead = normalizeMetaLead(row);
        if (!lead) {
          skipped++;
          continue;
        }
        const res = await insertMetaLead(env.DB, lead);
        if (res.inserted) imported++;
        else skipped++;
      }
      return redirect(`/admin?imported=${imported}&skipped=${skipped}`);
    }

    if (url.pathname === "/admin/lead") {
      if (request.method === "GET") {
        const id = Number(url.searchParams.get("id"));
        if (!Number.isInteger(id) || id < 1) {
          return html(
            page(
              "Lead inexistent | Admin Taxedrum",
              `<h1>Lead inexistent</h1><p class="empty">Acest lead nu există sau a fost șters.</p><p><a class="back-link" href="/admin">Înapoi la toate leadurile</a></p>`,
              { authenticated: true }
            ),
            404
          );
        }
        return await leadPage(env, id, url);
      }
      if (request.method === "POST") {
        let form;
        try {
          form = await request.formData();
        } catch {
          return html(
            page(
              "Eroare | Admin Taxedrum",
              `<h1>Eroare</h1><p class="error" role="alert">Nu am putut citi formularul.</p><p><a class="back-link" href="/admin">Înapoi la toate leadurile</a></p>`,
              { authenticated: true }
            ),
            400
          );
        }
        const id = Number(form.get("id"));
        if (!Number.isInteger(id) || id < 1) return redirect("/admin");
        if (form.get("action") === "delete") {
          await env.DB.prepare("DELETE FROM leads WHERE id = ?").bind(id).run();
          return redirect("/admin?deleted=1");
        }
        const status = String(form.get("status") ?? "");
        const notes = String(form.get("notes") ?? "").trim().slice(0, 5000);
        if (!STATUSES.includes(status)) return redirect(`/admin/lead?id=${id}&error=status`);
        await env.DB.prepare("UPDATE leads SET status = ?, notes = ? WHERE id = ?").bind(status, notes, id).run();
        return redirect(`/admin/lead?id=${id}&saved=1`);
      }
      return new Response("Method Not Allowed", { status: 405, headers: { Allow: "GET, POST" } });
    }

    return html(
      page(
        "Pagina nu există | Admin Taxedrum",
        `<h1>Pagina nu există</h1><p class="empty">Adresa accesată nu există în admin.</p><p><a class="back-link" href="/admin">Înapoi la toate leadurile</a></p>`,
        { authenticated: true }
      ),
      404
    );
  } catch (err) {
    console.error("Admin error:", err);
    return html(
      page(
        "Eroare | Admin Taxedrum",
        `<h1>Eroare</h1><p class="error" role="alert">A apărut o eroare de server. Încearcă din nou.</p><p><a class="back-link" href="/admin">Înapoi la toate leadurile</a></p>`,
        { authenticated: isAuthed }
      ),
      500
    );
  }
}
