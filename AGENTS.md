# Taxedrum site

- Domain `taxedrum.com` via Cloudflare Registrar.
- Cloudflare Worker (`worker.js`) + static assets (`index.html`, `merci.html`), deployed with Wrangler.
- After every change: commit, push to `origin/main` (`git pull --rebase --autostash`, `git push`), then `npx wrangler deploy`.
- Language: Romanian.

## Leads

- Form posts `POST /api/lead` (`worker.js`) -> validates -> inserts into D1 table `leads`.
- D1 database `taxedrum`, binding `DB` in `wrangler.jsonc`. Schema in `migrations/0001_leads.sql`.
- Schema change: add `migrations/NNNN_name.sql`, then `npx wrangler d1 migrations apply taxedrum --local` and `--remote`.
- Columns: `id`, `created`, `name`, `phone`, `email`, `availability`, `message`, `source`, `status`, `notes`.
- Status values (list in `admin.js` `STATUSES`): Nou, Fără răspuns, De sunat din nou, Interesat, Neinteresat, Client.

## Admin dashboard

- `/admin` (`admin.js`): list newest first, each lead links to `/admin/lead?id=N` (info, status, notes, delete).
- Auth: HTTP Basic, password in secret `ADMIN_PASSWORD` (`npx wrangler secret put ADMIN_PASSWORD`). Username ignored.
- Local dev: `.dev.vars` with `ADMIN_PASSWORD=...` (gitignored).
- One test lead: `npx wrangler d1 execute taxedrum --remote --command "INSERT INTO leads (created, name, phone) VALUES ('2026-01-01T00:00:00Z', 'test', '0700000000')"`; delete from `/admin`.
