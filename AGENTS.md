# Taxedrum site

- `taxedrum.com` (Cloudflare Registrar) -> Worker `taxedrum` + static assets, deployed with Wrangler from this folder.
- After every change: commit, `git pull --rebase --autostash`, `git push`, then `npx wrangler deploy`.
- Language: Romanian.

## Files

- `worker.js`: HTTPS and `www` -> apex redirect, HSTS, `X-Content-Type-Options: nosniff`, `POST /api/lead` and `POST /api/meta-lead` -> D1 insert, `/api/*` 404 JSON, `/admin*` -> `admin.js`, else static assets (`not_found_handling: "404-page"`).
- `admin.js`: server-rendered dashboard (no framework, no build step) with Facebook CSV backup importer at `/admin/import`.
- `meta-leads.js`: shared Facebook Instant Form normalizer, CSV parser, constant-time compare, and duplicate-safe D1 insert helper (used by `worker.js` and `admin.js`, excluded from public assets).
- `validation.js`: shared ES module (used by `worker.js` and `form.js`) for phone prefix normalization, email/lead checks, and Romanian error messages.
- `form.js`: progressive form controller (inline red errors, prefix auto-sync, JSON fetch keeping values on error).
- `style.css`: flat shared stylesheet (warm paper `#f5f5f2` header/hero/steps, white canvas `#ffffff` services/contact/legal, solid matte navy `#0f1f33` footer, cobalt `#005293`, self-hosted `Barlow` display font, form error states).
- `logo.svg` / `favicon.svg`: locked tilted cobalt OBU pass monogram (`05-cobalt-pass`).
- `fonts/`: self-hosted SIL OFL `Barlow-SemiBold.woff2` and `Barlow-Bold.woff2` (full Romanian comma-below glyphs).
- `img/`: paper-normalized lossless WebP editorial cartoons (`hero-truck.webp`, `spot-routes.webp`, `spot-compare.webp`, `spot-barrier.webp`) blended via `mix-blend-mode: multiply`, plus self-hosted `anpc-sal.svg`.
- `index.html`, `merci.html`, `404.html`, `confidentialitate.html`, `termeni.html`: landing page + form, thank-you page, not-found page, privacy policy, terms.
- `migrations/`: D1 SQL migrations.
- `.assetsignore`: excludes worker code, migrations and docs from being served (`validation.js` stays served for `form.js`).
- `../legal.md`: verified company details, completed compliance checklist, and future triggers (outside `site/`).

## Design & copy rules

- Zero em dashes (U+2014) anywhere in `site/` (HTML, JS, worker errors, titles, meta). Use `|` in titles, `-` for ranges/routes, periods or commas in text.
- Flat industrial/editorial UI: solid matte surfaces only. No CSS gradients, glows, shadows, `backdrop-filter`, pill badges/chips, all-caps eyebrows, bento cards, icon boxes, hover lifts, or `"Inter"`. Max `border-radius: 4px`.
- Concrete Romanian copy: no AI buzzwords, triads, or trailing filler clauses.
- Zero third-party requests, CDNs, or tracking scripts (all fonts and illustrations are self-hosted in `fonts/` and `img/`).

## Leads (D1)

- Database `taxedrum-eu` (`--jurisdiction eu`), binding `DB` (`wrangler.jsonc`); table `leads` created by `migrations/0001_leads.sql`, extended with `contact_method` by `0002_contact_method.sql`, and extended with nullable unique `external_id` by `0003_external_id.sql`.
- Columns: `id`, `created`, `name`, `phone`, `email`, `contact_method`, `availability`, `message`, `source`, `status`, `notes`, `external_id`.
- `POST /api/meta-lead`: Make.com (EU) webhook endpoint guarded by `X-Meta-Lead-Secret` matching secret `META_LEAD_SECRET` (`npx wrangler secret put META_LEAD_SECRET`). Uses `meta-leads.js` (`INSERT OR IGNORE` on `external_id = "meta:<lead_id>"`), returns `200` on duplicates so Make retries succeed.
- `POST /admin/import`: authenticated CSV upload backup (max 2 MB, 1,000 rows) parsing Meta Leads Center UTF-8 CSV exports through the same `meta-leads.js` pipeline.
- `POST /api/lead` takes required `name`, `phone_prefix` (default `+40`), `phone`, `email`, `contact_method` (`Telefon`, `Mesaje`, `Email`), `consent=1`; optional `availability` (saved only when `contact_method=Telefon`), `message`; honeypot `website`. Validated via `validation.js`, phone stored normalized as E.164. With `Accept: application/json`: `200` `{ ok: true, redirect: "/merci" }`, bad input `400` `{ ok: false, message, errors }`, DB error `503` `{ ok: false, message }`. Without it: bad input -> `303 /?eroare=1#contact`, DB error -> `303 /?eroare=2#contact`, success -> `303 /merci`. Other methods -> `405`.
- `source` = UTM/gclid/fbclid params from the `Referer` header.
- Schema change: add `migrations/NNNN_name.sql`, then `npx wrangler d1 migrations apply taxedrum-eu --local` and again with `--remote`.

## Admin

- `/admin`: leads newest first, each links to `/admin/lead?id=N`.
- `/admin/lead?id=N`: lead info, status dropdown, notes textarea, Save, Delete.
- Status values in `STATUSES` (`admin.js`): Nou, Fără răspuns, De sunat din nou, Interesat, Neinteresat, Client.
- Auth: `/admin/login` password form (no username), password = secret `ADMIN_PASSWORD` (`npx wrangler secret put ADMIN_PASSWORD`). Success sets a 1-year `HttpOnly; Secure` cookie `admin`; other `/admin*` requests without it redirect to `/admin/login`. Wrong password -> 401. Changing the secret invalidates all sessions.
- Local dev: `printf 'ADMIN_PASSWORD=pw\n' > .dev.vars` (gitignored), then `npx wrangler dev --local-protocol https` (worker redirects http -> https).
- Live test lead: submit the form, then delete it from `/admin`; direct insert: `npx wrangler d1 execute taxedrum-eu --remote --command "INSERT INTO leads (created, name, phone) VALUES ('2026-01-01T00:00:00Z', 'test', '0700000000')"`.

## Email

- `@taxedrum.com` inbound mail uses Cloudflare Email Routing -> Gmail; outbound mail uses Resend SMTP (`eu-west-1`, `smtp.resend.com:465`, user `resend`) via Gmail "Send mail as". Full setup details live in `../AGENTS.md`.
- Never commit Resend API keys. If `worker.js` ever sends automated email, store the key via `npx wrangler secret put RESEND_API_KEY` (and gitignored `.dev.vars` locally).
