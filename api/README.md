# AI Race Engineer — CFD API foundation

This directory contains the first-stage FastAPI service for the Aerodynamics Lab.

## Architecture

```
GitHub Pages frontend
  └── js/aero-lab.js
        └── HTTPS /health, /api/v1/cfd/*
              └── FastAPI service (this directory)
                    └── SimScale Python SDK adapter (next stage)
                          └── SimScale cloud solver
```

The browser must never receive the SimScale API key. Store it only as a backend environment variable.

## Run locally

Python 3.10+ recommended.

```bash
cd api
python -m venv .venv
# Windows: .venv\\Scripts\\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Set `CORS_ORIGINS` to your exact deployed frontend origin, for example:

```bash
CORS_ORIGINS=https://pritishnandy060307-jpg.github.io
```

Do not commit `.env` files or API credentials. See `.env.example`.

## Current stage boundary

- `GET /health` reports backend availability and whether a server-side SimScale key is present.
- `GET /api/v1/cfd/config` publishes accepted formats and configuration enums.
- `POST /api/v1/cfd/jobs` validates file type, size and configuration, then intentionally returns HTTP 501. This prevents the UI from pretending a real simulation was launched before a validated SimScale project/template, geometry-import workflow, solver setup and run lifecycle are implemented.
- `GET /api/v1/cfd/jobs/{job_id}` is reserved for the future job store.

## Next implementation stage

Use the official SimScale Python SDK and a validated project template to implement:
1. Create/reuse a project.
2. Upload geometry to SimScale storage and import it.
3. Map geometry regions and create the flow domain.
4. Configure the selected solver, boundary conditions, mesh and force/moment result controls.
5. Run setup validation and cost/runtime estimation.
6. Start the run, persist project/simulation/run IDs, and expose status/results.
7. Retrieve force coefficients and field/report assets.

A configured API key alone is not proof that a simulation is ready to run.
