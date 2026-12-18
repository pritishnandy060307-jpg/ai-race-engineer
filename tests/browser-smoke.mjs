import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml"
};

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url || "/", "http://127.0.0.1");
    const pathname = decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname);
    const filename = resolve(root, "." + pathname);
    if (filename !== root && !filename.startsWith(root + sep)) {
      response.writeHead(403).end("Forbidden");
      return;
    }
    const body = await readFile(filename);
    response.writeHead(200, { "Content-Type": mime[extname(filename)] || "application/octet-stream" });
    response.end(body);
  } catch {
    response.writeHead(404).end("Not found");
  }
});

await new Promise((resolveListen, reject) => {
  server.once("error", reject);
  server.listen(0, "127.0.0.1", resolveListen);
});
const address = server.address();
const origin = "http://127.0.0.1:" + address.port;

let browser;
const pageErrors = [];
const failedRequests = [];
try {
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.on("pageerror", error => pageErrors.push(error.message));
  page.on("requestfailed", request => failedRequests.push({url:request.url(),error:request.failure()?.errorText}));
  const homeResponse = await page.goto(origin, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1500);
  const startup = await page.evaluate(() => ({
    readyState: document.readyState,
    title: document.title,
    url: location.href,
    bodyText: document.body?.innerText?.slice(0, 500),
    scripts: [...document.scripts].map(script => script.src),
    dashboard: Boolean(document.getElementById("phase2Dashboard")),
    importPanel: Boolean(document.getElementById("telemetryImportPanel"))
  }));
  if (!homeResponse?.ok() || !startup.dashboard || !startup.importPanel || pageErrors.length) {
    throw new Error("Browser startup diagnostics: " + JSON.stringify({httpStatus:homeResponse?.status(),startup,pageErrors,failedRequests,root,origin}));
  }
  await page.locator("#telemetryImportPanel").waitFor({ state: "attached" });

  const view = async name => page.locator('.main-tab[data-view="' + name + '"]').click();

  await view("dashboard");
  assert.equal(await page.locator("#phase2Dashboard").isVisible(), true, "Dashboard session panel should be visible");

  await view("setup");
  for (const id of ["telemetrySourcePanel", "setupManagerPanel", "integratedModelPanel"]) {
    assert.equal(await page.locator("#" + id).isVisible(), true, "Setup panel " + id + " should be visible");
  }

  await view("telemetry");
  assert.equal(await page.locator("#telemetrySourcePanel").isVisible(), true);

  await view("analysis");
  for (const id of ["lapComparisonPanel", "performanceAnalysis", "raceInsights", "aiRaceEngineerPanel"]) {
    assert.equal(await page.locator("#" + id).isVisible(), true, "Analysis panel " + id + " should be visible");
  }

  await view("engineering-tools");
  assert.equal(await page.locator("#allToolsSection").isVisible(), true);
  assert.ok(await page.locator("#allToolsGrid .tool-card").count() >= 20, "Toolbox should render its tools");

  await view("rulebooks");
  assert.equal(await page.locator("#rulebookSection").isVisible(), true);
  assert.ok(await page.locator("#rulebookGrid .rulebook-card").count() >= 5, "Rulebook sources should render");

  await view("paddock");
  assert.equal(await page.locator("#paddockNewsSection").isVisible(), true);
  await page.waitForFunction(() => {
    const count = document.getElementById("paddockStoryCount");
    return count && Number.parseInt(count.textContent, 10) > 0;
  }, null, { timeout: 10000 });

  await view("aero");
  assert.equal(await page.locator("#aeroLabSection").isVisible(), true);

  await view("import");
  assert.equal(await page.locator("#telemetryImportPanel").isVisible(), true);
  await page.locator("#telemetryCsvFile").setInputFiles({
    name: "browser-import.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("timeSeconds,speedKmh,rpm\n0,15,1200\n0.2,25,2400\n")
  });
  await page.waitForFunction(() => document.getElementById("telemetryImportStatus")?.textContent === "FILE READY");
  await page.locator("#loadTelemetryDataset").click();
  await page.waitForFunction(() => document.getElementById("telemetryImportStatus")?.textContent === "DATA LOADED");

  await view("setup");
  await page.locator("#telemetrySource").selectOption("csv");
  await page.locator("#telemetryCsv").setInputFiles({
    name: "browser-replay.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("timeSeconds,speedKmh,rpm,throttlePercent,brakePercent,gear\n0,10,1000,20,0,1\n0.2,20,2000,40,0,2\n")
  });
  await page.locator("#connectTelemetry").click();
  await page.waitForFunction(() => document.getElementById("telemetrySourceBadge")?.textContent === "CSV REPLAY COMPLETE", null, { timeout: 10000 });
  assert.match(await page.locator("#speed").textContent(), /20/);

  await view("engineering-tools");
  const search = page.locator("#allToolsSearch");
  await search.fill("Downforce");
  await page.locator("#allToolsGrid .open-tool-button").click();
  await page.locator("#downforceSpeed").fill("60");
  await page.locator("#downforceDensity").fill("1.225");
  await page.locator("#downforceCoefficient").fill("2");
  await page.locator("#downforceArea").fill("1");
  await page.locator("#calculateDownforceButton").click();
  assert.ok(Number.parseFloat(await page.locator("#downforceN").textContent()) > 300, "Downforce calculator should return a positive physical result");

  await view("engineering-tools");
  await search.fill("Humidity");
  await page.locator("#allToolsGrid .open-tool-button").click();
  await page.locator("#calculateHumidityButton").click();
  const absoluteHumidity = await page.locator("#humidityAbsolute").textContent();
  const vapourMassFraction = await page.locator("#humidityMassFraction").textContent();
  assert.notEqual(absoluteHumidity, vapourMassFraction, "Absolute humidity and mass fraction must not display the same quantity");

  await view("engineering-tools");
  await search.fill("Spring Rate");
  await page.locator("#allToolsGrid .open-tool-button").first().click();
  await page.locator("#calculateSpringRateButton").click();
  assert.match(await page.locator("#springWheelRate").textContent(), /78\.13 N\/mm/);

  await view("engineering-tools");
  await search.fill("Tyre Load Transfer");
  await page.locator("#allToolsGrid .open-tool-button").click();
  await page.locator("#calculateTyreLoadTransferButton").click();
  assert.ok(Number.parseFloat(await page.locator("#tltTotal").textContent()) > 1400, "Tyre load-transfer model should report a positive outside-inside load difference");

  const tabsFit = await page.locator(".main-tabs").evaluate(nav => {
    const bounds = nav.getBoundingClientRect();
    return [...nav.querySelectorAll(".main-tab")].every(tab => {
      const rect = tab.getBoundingClientRect();
      return rect.left >= bounds.left - 1 && rect.right <= bounds.right + 1;
    });
  });
  assert.equal(tabsFit, true, "Main navigation tabs should fit inside the mobile navigation container");
  assert.deepEqual(pageErrors, [], "Browser runtime should not emit uncaught page errors");

  console.log("Browser smoke checks passed: navigation, Paddock, imports, CSV replay, calculators and mobile tab layout.");
} finally {
  if (browser) await browser.close();
  await new Promise(resolveClose => server.close(resolveClose));
}
