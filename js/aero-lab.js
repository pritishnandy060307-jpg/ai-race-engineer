const MAX_FILE_BYTES = 100 * 1024 * 1024;
const ALLOWED_EXTENSIONS = new Set(["step", "stp", "stl"]);
const $ = (id) => document.getElementById(id);
let selectedGeometry = null;
let activeJobId = null;
let pollHandle = null;

function apiBase() {
    return ($("aeroApiUrl")?.value || "").trim().replace(/\/+$/, "");
}
function setStatus(message, kind = "neutral") {
    const el = $("aeroApiStatus");
    if (!el) return;
    el.textContent = message;
    el.dataset.state = kind;
}
function setJobMessage(message) {
    const el = $("aeroJobMessage");
    if (el) el.textContent = message;
}
function getConfig() {
    return {
        solver: "simscale",
        analysisType: $("aeroAnalysis").value,
        flowType: $("aeroFlowType").value,
        turbulenceModel: $("aeroTurbulence").value,
        inletVelocityMps: Number($("aeroVelocity").value),
        airDensityKgM3: Number($("aeroDensity").value),
        referenceTemperatureC: Number($("aeroTemperature").value),
        units: "SI"
    };
}
function validateConfig(config) {
    if (!Number.isFinite(config.inletVelocityMps) || config.inletVelocityMps <= 0 || config.inletVelocityMps > 500) return "Inlet velocity must be between 0 and 500 m/s.";
    if (!Number.isFinite(config.airDensityKgM3) || config.airDensityKgM3 < 0.1 || config.airDensityKgM3 > 5) return "Air density must be between 0.1 and 5 kg/m³.";
    if (!Number.isFinite(config.referenceTemperatureC) || config.referenceTemperatureC < -50 || config.referenceTemperatureC > 100) return "Reference temperature must be between -50 and 100 °C.";
    return "";
}
function setSubmitEnabled(enabled) {
    const button = $("aeroSubmitJob");
    if (button) button.disabled = !enabled;
}
async function checkApi() {
    if (!apiBase()) return setStatus("Enter your backend URL first.", "error");
    setStatus("Checking backend…");
    try {
        const response = await fetch(`${apiBase()}/health`, { headers: { "Accept": "application/json" } });
        if (!response.ok) throw new Error(`Backend returned HTTP ${response.status}`);
        const data = await response.json();
        setStatus(`Connected · API ${data.version || "available"} · SimScale key: ${data.simscale_configured ? "present" : "missing"} · adapter: ${data.simscale_adapter_ready ? "ready" : "not implemented yet"}`, "success");
        setSubmitEnabled(Boolean(data.simscale_configured && data.simscale_adapter_ready));
    } catch (error) {
        setSubmitEnabled(false);
        setStatus(`Connection failed: ${error.message}. Start the FastAPI service and check CORS/API URL.`, "error");
    }
}
async function submitJob() {
    if (!selectedGeometry) return setJobMessage("Choose a STEP, STP or STL geometry file first.");
    const config = getConfig();
    const validationError = validateConfig(config);
    if (validationError) return setJobMessage(validationError);
    const form = new FormData();
    form.append("geometry", selectedGeometry);
    form.append("config", JSON.stringify(config));
    $("aeroSubmitJob").disabled = true;
    $("aeroJobStatus").textContent = "SUBMITTING";
    setJobMessage("Uploading geometry and requesting a CFD job…");
    try {
        const response = await fetch(`${apiBase()}/api/v1/cfd/jobs`, { method: "POST", body: form });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.detail || `Request failed (HTTP ${response.status})`);
        activeJobId = data.job_id;
        $("aeroJobId").textContent = activeJobId || "—";
        $("aeroJobStatus").textContent = data.status || "QUEUED";
        $("aeroJobProgress").textContent = data.progress ?? "—";
        setJobMessage(data.message || "Job accepted. Waiting for solver updates.");
        if (activeJobId) startPolling();
    } catch (error) {
        $("aeroJobStatus").textContent = "NOT STARTED";
        setJobMessage(error.message);
    } finally {
        $("aeroSubmitJob").disabled = false;
    }
}
function startPolling() {
    clearInterval(pollHandle);
    pollHandle = setInterval(pollJob, 5000);
    pollJob();
}
async function pollJob() {
    if (!activeJobId) return;
    try {
        const response = await fetch(`${apiBase()}/api/v1/cfd/jobs/${encodeURIComponent(activeJobId)}`);
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.detail || `Status request failed (HTTP ${response.status})`);
        $("aeroJobStatus").textContent = data.status || "UNKNOWN";
        $("aeroJobProgress").textContent = data.progress ?? "—";
        $("aeroJobResults").textContent = data.results_url ? "Available" : "Not ready";
        setJobMessage(data.message || "Job status refreshed.");
        if (["FINISHED", "FAILED", "CANCELED"].includes(String(data.status).toUpperCase())) clearInterval(pollHandle);
    } catch (error) {
        setJobMessage(`Could not refresh job status: ${error.message}`);
    }
}
function init() {
    const tab = $("openAeroLab");
    const section = $("aeroLabSection");
    if (!tab || !section) return;
    tab.addEventListener("click", () => {
        window.setMainView?.("aero");
        section.hidden = false;
        section.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    $("aeroGeometryFile").addEventListener("change", (event) => {
        const file = event.target.files?.[0] || null;
        selectedGeometry = null;
        setSubmitEnabled(false);
        if (!file) return;
        const extension = file.name.split(".").pop().toLowerCase();
        if (!ALLOWED_EXTENSIONS.has(extension)) {
            event.target.value = "";
            $("aeroFileName").textContent = "Unsupported file";
            $("aeroFileMeta").textContent = "Use STEP, STP or STL.";
            return;
        }
        if (file.size > MAX_FILE_BYTES) {
            event.target.value = "";
            $("aeroFileName").textContent = "File exceeds 100 MB";
            $("aeroFileMeta").textContent = "Choose a smaller geometry file.";
            return;
        }
        selectedGeometry = file;
        $("aeroFileName").textContent = file.name;
        $("aeroFileMeta").textContent = `${(file.size / 1024 / 1024).toFixed(2)} MB · ${extension.toUpperCase()}`;
    });
    $("aeroCheckApi").addEventListener("click", checkApi);
    $("aeroSubmitJob").addEventListener("click", submitJob);
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
else init();
