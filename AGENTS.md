# Taxedrum site

- `taxedrum.com` (Cloudflare Registrar) -> Worker `taxedrum` + static assets, deployed with Wrangler from this folder.
- After every change: commit, `git pull --rebase --autostash`, `git push`, then `npx wrangler deploy`.
- Language: Romanian.

## Files

- `worker.js`: HTTPS redirect, HSTS, `POST /api/lead` -> D1 insert, `/admin*` -> `admin.js`, else static assets.
- `admin.js`: server-rendered dashboard (no framework, no build step).
- `index.html`, `merci.html`: landing page + form, thank-you page.
- `migrations/`: D1 SQL migrations.
- `.assetsignore`: excludes worker code, migrations and docs from being served.

## Leads (D1)

- Database `taxedrum`, binding `DB` (`wrangler.jsonc`); table `leads` created by `migrations/0001_leads.sql`.
- Columns: `id`, `created`, `name`, `phone`, `email`, `availability`, `message`, `source`, `status`, `notes`.
- `POST /api/lead` takes `name`, `phone`, `email`, `availability`, `message`, `consent=1`, honeypot `website`. Phone or email required; bad input -> `303 /?eroare=1#contact`, DB error -> `303 /?eroare=2#contact`, success -> `303 /merci`. Other methods -> `405`.
- `source` = UTM/gclid/fbclid params from the `Referer` header.
- Schema change: add `migrations/NNNN_name.sql`, then `npx wrangler d1 migrations apply taxedrum --local` and again with `--remote`.

## Admin

- `/admin`: leads newest first, each links to `/admin/lead?id=N`.
- `/admin/lead?id=N`: lead info, status dropdown, notes textarea, Save, Delete.
- Status values in `STATUSES` (`admin.js`): Nou, Fără răspuns, De sunat din nou, Interesat, Neinteresat, Client.
- Auth: `/admin/login` password form (no username), password = secret `ADMIN_PASSWORD` (`npx wrangler secret put ADMIN_PASSWORD`). Success sets a 1-year `HttpOnly; Secure` cookie `admin`; other `/admin*` requests without it redirect to `/admin/login`. Wrong password -> 401. Changing the secret invalidates all sessions.
- Local dev: `printf 'ADMIN_PASSWORD=pw\n' > .dev.vars` (gitignored), then `npx wrangler dev --local-protocol https` (worker redirects http -> https).
- Live test lead: submit the form, then delete it from `/admin`; direct insert: `npx wrangler d1 execute taxedrum --remote --command "INSERT INTO leads (created, name, phone) VALUES ('2026-01-01T00:00:00Z', 'test', '0700000000')"`.
