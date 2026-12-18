# Taxedrum site

- Owner bought domain `taxedrum.com` via Cloudflare Registrar.
- Static site: `index.html`, `merci.html`, deployed with Wrangler on Cloudflare.
- After every change: commit, push to `origin/main` (`git pull --rebase --autostash`, `git push`), then deploy with Wrangler (`npx wrangler deploy`) so the site stays synced and live.
- Language: Romanian.

## Leads

- Form posts `POST /api/lead` (`worker.js`) -> validates -> POSTs JSON `{token, date, name, phone, email, availability, message, source}` to the Google Apps Script web app (`env.SHEET_URL`).
- Secrets: `npx wrangler secret put SHEET_URL`, `npx wrangler secret put SHEET_TOKEN`. Local dev in `.dev.vars` (gitignored).
- `sheet/apps-script.gs` is the script the owner pastes into the Google Sheet bound script (not deployed by Wrangler; excluded via `.assetsignore`).
- Database + dashboard = one Google Sheet, tab `Leaduri`. Owner account: rares.teposu@gmail.com; shared with tiberiuteposu@yahoo.com as Editor.
- Columns: Data, Nume, Telefon, Email, Disponibilitate, Mesaj, Sursă, Statut, Apelat, Note, Arhivat.
- Do not change the `POST /api/lead` field names or the sheet columns without updating both `worker.js` and `apps-script.gs`.

## One-time Google setup (owner)

1. Create a Google Sheet in rares.teposu@gmail.com, name it `Taxedrum leaduri`.
2. Share it with tiberiuteposu@yahoo.com as Editor.
3. Extensions -> Apps Script, paste `sheet/apps-script.gs`.
4. Project Settings -> Script Properties: `TOKEN` = long random string.
5. Run `setup()` once and approve permissions.
6. Deploy -> New deployment -> Web app, Execute as: Me, Who has access: Anyone -> copy the `/exec` URL.
7. Run `npx wrangler secret put SHEET_URL` (paste `/exec` URL) and `npx wrangler secret put SHEET_TOKEN` (paste the same token).
