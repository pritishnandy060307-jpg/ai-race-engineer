# AI Race Engineer
Motorsport engineering, vehicle dynamics, aerodynamics and telemetry analysis platform.

## The Paddock — Motorsport Newsroom

The Paddock adds a searchable motorsport news view to the dashboard. It groups RSS headlines into Formula 1, Formula E, MotoGP, endurance, rally, electric racing, engineering and Formula Student categories. Story cards link to the original publisher; summaries are short RSS excerpts, not republished articles.

### News refresh

- `scripts/refresh-news.mjs` fetches and normalizes RSS/Atom feeds using Node.js built-ins.
- `data/motorsport-news.json` is the static feed consumed by the browser.
- `.github/workflows/refresh-news.yml` refreshes the feed every six hours and can also be run manually from **Actions → Refresh motorsport news → Run workflow**.
- The workflow requests write access to repository contents via its GitHub Actions token. If runs cannot push updates, check **Settings → Actions → General → Workflow permissions** and allow read/write access to repository contents.

The browser does not scrape publisher sites directly, avoiding common RSS CORS restrictions. A failed source is logged; successful sources continue to update the feed, and a run where all sources fail leaves the previous JSON file untouched.


## Vehicle Thermal Lab

The Thermal Lab adds a browser-based transient lumped-parameter thermal model for brake rotors, tyres, motor, battery and coolant/radiator. It supports configurable track-duty inputs, component temperature limits, peak-temperature reporting and temperature-history plots. See [the model notes](docs/vehicle-thermal-lab.md) for equations, assumptions, defaults and limitations. This is an early concept model, not a validated CFD/FEA solver.
