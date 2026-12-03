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

## Telemetry Intelligence

The telemetry workspace supports browser-local CSV import, channel mapping, unit conversion, quality checks, trace visualization, lap segmentation and a rule-based engineering report.

### CSV format

Required channels:
- `time` or `timestamp`: elapsed time in seconds (or choose milliseconds in the importer).
- `speed`: vehicle speed in km/h (or choose m/s in the importer).

Optional channels:
- `rpm`, `throttle`, `brake`, `gear`, `steering`
- `lateral_g`, `longitudinal_g`
- `lap`, `lap_time_s`
- `distance_m` (or kilometres selected in the importer)
- `latitude`, `longitude`

The importer maps common header aliases and lets the user override detected columns. Files are parsed in the browser; raw telemetry is not uploaded to a server. Duplicate timestamps are removed (latest row retained). Missing required values and implausible speed/time data reject the dataset. Optional channel range issues are reported as data-quality warnings.

### Analysis behaviour and limitations

- Lap boundaries use an explicit lap-number channel when available.
- If lap number is unavailable, a reset in cumulative distance is used as a heuristic.
- Without either, the recording is analysed as one continuous run.
- The report calculates five equal-progress sectors with speed, braking, throttle and lateral-G summaries. These are progress windows, not physical corner IDs.
- Physical corner-by-corner diagnosis requires a track map and correctly aligned GPS or distance data. No track geometry or setup fault is inferred from the CSV alone.
- Rule-based observations are prompts for engineering review, not automatic setup prescriptions.
- Imported telemetry remains separate from generated demo-session telemetry.

### Sample import

A two-lap example dataset is included at `examples/telemetry-sample.csv`. It contains elapsed time, speed, RPM, throttle, brake, gear, steering, G-forces, lap number/time, distance and GPS columns. Use it to smoke-test the importer and lap comparison UI.

Manual browser smoke test:
1. Open the deployed site and choose **Import Data**.
2. Select `examples/telemetry-sample.csv` from the repository download.
3. Confirm Time, Speed, Lap, Lap time, Distance and the other available channels are mapped correctly.
4. Keep time in seconds, speed in km/h and distance in metres; click **Load Dataset**.
5. Confirm the imported charts, two-lap comparison, five-sector report and braking-event table appear.
6. Click **Export cleaned telemetry CSV**, then **Clear Imported Data**. Confirm the live demo session remains separate and its charts can resume receiving demo samples.

### Automated tests

Run the pure analysis tests with Node.js 22:

```bash
node --test tests/telemetry-analysis.test.mjs
```

GitHub Actions runs the same test command on relevant pushes and pull requests.
