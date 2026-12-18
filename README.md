# AI Race Engineer
Motorsport engineering, vehicle dynamics, aerodynamics and telemetry analysis platform.

## Engineering validation

Run the browser-independent regression suite with Node.js 22:

```bash
node --experimental-default-type=module --test tests/*.test.js
```

The tests cover humidity quantities, lateral tyre-load equilibrium, suspension motion-ratio convention, invalid load cases, turbulence edge cases, and telemetry CSV parsing. Calculators remain first-order estimates and require vehicle-specific validation before design decisions.


## The Paddock — Motorsport Newsroom

The Paddock adds a searchable motorsport news view to the dashboard. It groups RSS headlines into Formula 1, Formula E, MotoGP, endurance, rally, electric racing, engineering and Formula Student categories. Story cards link to the original publisher; summaries are short RSS excerpts, not republished articles.

### News refresh

- `scripts/refresh-news.mjs` fetches and normalizes RSS/Atom feeds using Node.js built-ins.
- `data/motorsport-news.json` is the static feed consumed by the browser.
- `.github/workflows/refresh-news.yml` refreshes the feed every six hours and can also be run manually from **Actions → Refresh motorsport news → Run workflow**.
- The workflow requests write access to repository contents via its GitHub Actions token. If runs cannot push updates, check **Settings → Actions → General → Workflow permissions** and allow read/write access to repository contents.

The browser does not scrape publisher sites directly, avoiding common RSS CORS restrictions. The feed includes a dedicated Autosport Formula E source. Formula Student currently has no verified dedicated public RSS endpoint in this integration, so those headlines are included only when another configured publisher classifies them as Formula Student. A failed source is logged; successful sources continue to update the feed, and a run where all sources fail leaves the previous JSON file untouched.
