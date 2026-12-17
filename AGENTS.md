# Taxedrum site

- Owner bought domain `taxedrum.com` via Cloudflare Registrar.
- Static site: `index.html`, deployed with Wrangler on Cloudflare.
- After every change: commit, push to `origin/main` (`git pull --rebase --autostash`, `git push`), then deploy with Wrangler (`npx wrangler deploy`) so the site stays synced and live.
