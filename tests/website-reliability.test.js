import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir, access } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { parseCsv } from "../js/telemetry-utils.js";

test("CSV parser handles CRLF, quoted commas and escaped quotes", () => {
 const rows=parseCsv('timeSeconds,speedKmh,note\r\n0,12.5,"corner, exit"\r\n0.2,14.0,"said ""go"""\r\n');
 assert.equal(rows.length,2);
 assert.equal(rows[0].note,"corner, exit");
 assert.equal(rows[1].note,'said "go"');
});
test("CSV parser supports semicolon and tab delimiters", () => {
 assert.deepEqual(parseCsv("time;speed\n0;10\n1;12"),[{time:"0",speed:"10"},{time:"1",speed:"12"}]);
 assert.deepEqual(parseCsv("time\tspeed\n0\t10\n1\t12"),[{time:"0",speed:"10"},{time:"1",speed:"12"}]);
});
test("CSV parser rejects unclosed quoted fields", () => assert.throws(()=>parseCsv('time,speed\n0,"12'),/unclosed quoted field/i));
test("static IDs are unique and Import/Aero tabs have managed views", async () => {
 const html=await readFile(new URL("../index.html",import.meta.url),"utf8");
 const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
 assert.equal(new Set(ids).size,ids.length);
 assert.match(html,/id="openTelemetryImport" data-view="import"/);
 assert.match(html,/id="openAeroLab" data-view="aero"/);
 assert.match(html,/Absolute Humidity \(kg\/m³\)/);
});
test("central navigation handles Import and Aerodynamics Lab views", async () => {
 const js=await readFile(new URL("../js/rulebooks.js",import.meta.url),"utf8");
 assert.match(js,/view === "import"/);
 assert.match(js,/view === "aero"/);
 assert.match(js,/window\.setMainView = setMainView/);
 const nav=await readFile(new URL("../js/vehicle-navigation.js",import.meta.url),"utf8");
 assert.doesNotMatch(nav,/phase2-enhancements/);
 const dashboard=await readFile(new URL("../js/phase2-dashboard.js",import.meta.url),"utf8");
 assert.match(dashboard,/id="currentSector"/);
 assert.doesNotMatch(dashboard,/sessionSeconds % 60/);
});
test("session telemetry history is larger than the chart display buffer and demo display does not record samples again", async () => {
 const telemetry=await readFile(new URL("../js/telemetry.js",import.meta.url),"utf8");
 const upgrades=await readFile(new URL("../js/engineering-upgrades.js",import.meta.url),"utf8");
 assert.match(telemetry,/HISTORY_LIMIT=50000/);
 assert.match(upgrades,/history\[key\]\.length > 50000/);
 assert.doesNotMatch(upgrades,/applyTelemetry\(window\.raceTelemetry,"DEMO SIMULATION"\)/);
});
test("session storage schema includes all dashboard thermal and electrical channels", async () => {
 const state=await readFile(new URL("../js/state.js",import.meta.url),"utf8");
 const telemetry=await readFile(new URL("../js/telemetry.js",import.meta.url),"utf8");
 for (const channel of ["engineTemp","coolantTemp","oilTemp","batteryVoltage","batteryCurrent"]) {
  assert.match(state,new RegExp(channel));
  assert.match(telemetry,new RegExp(channel));
 }
});
test("mobile main navigation wraps", async () => {
 const css=await readFile(new URL("../style.css",import.meta.url),"utf8");
 assert.match(css,/\.main-tabs\s*\{[^}]*flex-wrap:\s*wrap/s);
});

test("all local HTML assets and JavaScript module imports resolve", async () => {
 const root=fileURLToPath(new URL("..",import.meta.url));
 const html=await readFile(resolve(root,"index.html"),"utf8");
 const localAssets=[...html.matchAll(/(?:src|href)="([^"]+)"/g)]
  .map(match=>match[1].split(/[?#]/)[0])
  .filter(path=>path && !/^(?:https?:|data:|#)/i.test(path));
 for(const path of localAssets) await access(resolve(root,path));

 const entries=await readdir(root,{recursive:true});
 const jsFiles=entries.filter(path=>/\.(?:js|mjs)$/.test(path) && !path.startsWith(".git/"));
 for(const file of jsFiles){
  const source=await readFile(resolve(root,file),"utf8");
  const imports=[...source.matchAll(/\bimport\s+(?:[^'"]+?\s+from\s+)?["']([^"']+)["']/g)].map(match=>match[1]);
  for(const specifier of imports){
   if(!specifier.startsWith(".")) continue;
   const target=resolve(root,dirname(file),specifier.split(/[?#]/)[0]);
   await access(target);
  }
 }
});
