from __future__ import annotations

import json
import os
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Literal

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, ValidationError

APP_VERSION = "0.1.0"
MAX_UPLOAD_BYTES = 100 * 1024 * 1024
ALLOWED_EXTENSIONS = {".step", ".stp", ".stl"}

app = FastAPI(
    title="AI Race Engineer CFD API",
    version=APP_VERSION,
    description="Backend boundary for geometry intake and SimScale CFD orchestration.",
)

origins = [item.strip() for item in os.getenv("CORS_ORIGINS", "http://localhost:5500,http://127.0.0.1:5500").split(",") if item.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Accept"],
)


class CFDConfig(BaseModel):
    solver: Literal["simscale"] = "simscale"
    analysisType: Literal["steady", "transient"] = "steady"
    flowType: Literal["external", "internal"] = "external"
    turbulenceModel: Literal["kOmegaSST", "kEpsilon", "laminar"] = "kOmegaSST"
    inletVelocityMps: float = Field(gt=0, le=500)
    airDensityKgM3: float = Field(ge=0.1, le=5)
    referenceTemperatureC: float = Field(ge=-50, le=100)
    units: Literal["SI"] = "SI"


@app.get("/health")
async def health():
    return {
        "status": "ok",
        "version": APP_VERSION,
        "simscale_configured": bool(os.getenv("SIMSCALE_API_KEY")),
        "simscale_adapter_ready": False,
        "message": "Geometry intake/API foundation is online. Solver orchestration is not enabled in this stage.",
    }


@app.get("/api/v1/cfd/config")
async def cfd_config():
    return {
        "solver": "simscale",
        "accepted_geometry_extensions": sorted(ALLOWED_EXTENSIONS),
        "max_upload_bytes": MAX_UPLOAD_BYTES,
        "supported_analysis_types": ["steady", "transient"],
        "supported_flow_types": ["external", "internal"],
        "supported_turbulence_models": ["kOmegaSST", "kEpsilon", "laminar"],
        "units": "SI",
    }


@app.post("/api/v1/cfd/jobs", status_code=501)
async def create_cfd_job(
    geometry: UploadFile = File(...),
    config: str = Form(...),
):
    suffix = Path(geometry.filename or "").suffix.lower()
    if suffix not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=415, detail="Unsupported geometry format. Upload STEP, STP or STL.")
    try:
        CFDConfig.model_validate(json.loads(config))
    except (json.JSONDecodeError, ValidationError) as exc:
        raise HTTPException(status_code=422, detail=f"Invalid CFD configuration: {exc}") from exc

    content = await geometry.read(MAX_UPLOAD_BYTES + 1)
    if not content:
        raise HTTPException(status_code=400, detail="The uploaded geometry file is empty.")
    if len(content) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Geometry exceeds the 100 MB upload limit.")

    # Deliberately do not claim to launch a solver. The SimScale SDK adapter,
    # project/template mapping, storage upload and run lifecycle are the next stage.
    if not os.getenv("SIMSCALE_API_KEY"):
        raise HTTPException(status_code=503, detail="SimScale is not configured on the backend. Add SIMSCALE_API_KEY to the server environment.")
    raise HTTPException(
        status_code=501,
        detail="SimScale credentials are detected, but solver orchestration is not enabled yet. Stage 1 validates the API contract only.",
    )


@app.get("/api/v1/cfd/jobs/{job_id}")
async def get_cfd_job(job_id: str):
    raise HTTPException(status_code=404, detail=f"Unknown CFD job: {job_id}")
