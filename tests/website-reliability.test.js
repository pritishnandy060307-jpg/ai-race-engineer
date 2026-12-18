import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { parseCsv } from "../js/telemetry-utils.js";

test("CSV parser handles CRLF, quoted commas and escaped quotes", () => {
 const rows=parseCsv('timeSeconds,speedKmh,note\\r\\n0,12.5,"corner, exit"\\r\\n0.2,14.0,"said ""go"""\\r\\n');
 assert.equal(rows.length,2); assert.equal(rows[0].note,"corner, exit"); assert.equal(rows[1].note,'said "go"');
});
test("CSV parser supports semicolon and tab delimiters", () => {
 assert.deepEqual(parseCsv("time;speed\\n0;10\\n1;12"),[{time:"0",speed:"10"},{time:"1",speed:"12"}]);
 assert.deepEqual(parseCsv("time\\tspeed\\n0\\t10\\n1\\t12"),[{time:"0",speed:"10"},{time:"1",speed:"12"}]);
});
test("CSV parser rejects unclosed quoted fields", () => assert.throws(()=>parseCsv('time,speed\\n0,"12'),/unclosed quoted field/i));
test("static IDs are unique and Import/Aero tabs have managed views", async () => {
 const html=await readFile(new URL("../index.html",import.meta.url),"utf8");
 const ids=[...html.matchAll(/\\bid="([^"]+)"/g)].map(m=>m[1]);
 assert.equal(new Set(ids).size,ids.length);
 assert.match(html,/id="openTelemetryImport" data-view="import"/);
 assert.match(html,/id="openAeroLab" data-view="aero"/);
 assert.match(html,/Absolute Humidity \\(kg\\/m³\\)/);
});
test("central navigation handles Import and Aerodynamics Lab views", async () => {
 const js=await readFile(new URL("../js/rulebooks.js",import.meta.url),"utf8");
 assert.match(js,/view === "import"/); assert.match(js,/view === "aero"/); assert.match(js,/window\\.setMainView = setMainView/);
 const extra=await readFile(new URL("../js/phase2-enhancements.js",import.meta.url),"utf8");
 assert.doesNotMatch(extra,/id="currentSector"/);
});
test("mobile main navigation wraps", async () => {
 const css=await readFile(new URL("../style.css",import.meta.url),"utf8");
 assert.match(css,/\\.main-tabs\\s*\\{[^}]*flex-wrap:\\s*wrap/s);
});
