# AI Race Engineer
Motorsport engineering, vehicle dynamics, aerodynamics and telemetry analysis platform.

## The Paddock — Motorsport Newsroom

The Paddock adds a searchable motorsport news view to the dashboard. It groups RSS headlines into Formula 1, Formula E, MotoGP, endurance, rally, electric racing, engineering and Formula Student categories. Story cards link to the original publisher; summaries are short RSS excerpts, not republished articles.

### News refresh

- `scripts/refresh-news.mjs` fetches and normalizes RSS/Atom feeds using Node.js built-ins.
- `data/motorsport-news.json` is the static feed consumed by the browser.
- `.github/workflows/refresh-news.yml` refreshes the feed every six hours and can also be run manually from **Actions → Refresh motorsport news → Run workflow**.
- The workflow needs the GitHub Actions token to have read/write access to repository contents. Check **Settings → Actions → General → Workflow permissions** and select **Read and write permissions** if scheduled runs cannot push updates.

The browser does not scrape publisher sites directly, avoiding common RSS CORS restrictions. A failed source is logged; successful sources continue to update the feed, and a run where all sources fail leaves the previous JSON file untouched.
