import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { facts, robust, slumpInfo, swing } from "../scripts/facts.mjs";
import { DEFAULTS } from "../public/model.js";
import { SOURCES } from "../public/sources.js";
const root = new URL("../public/", import.meta.url), read = (f) => readFileSync(new URL(f, root), "utf8");
const html = read("index.html"), js = read("app.js"), css = read("style.css");

test("jede markierte Zahl im Text stimmt mit dem Modell überein", () => {
  const found = [...html.matchAll(/data-fact="(\w+)">([^<]+)</g)];
  assert.ok(found.length >= 10);
  for (const [, key, shown] of found) assert.equal(shown, String(facts[key]), key);
  assert.deepEqual([...new Set(found.map((f) => f[1]))].sort(), Object.keys(facts).sort());
});

test("die Raute aus der Flaute gibt es nur 2028 und 2029", () => {
  assert.deepEqual(slumpInfo.diamond, [false, true, true, false, false, false, false, false]);
});

test("in acht von neun Grundeinstellungen zählt die Nachfrage mehr als KI", () => {
  const demandFirst = Object.values(robust).filter((o) => { const [d, k] = swing(o); return d > k; });
  assert.equal(Object.keys(robust).length, 9); assert.equal(demandFirst.length, 8);
  const [d, k] = swing({ startGrowth: 0 }); assert.ok(d < k);
  assert.match(html, /neun anderen Grundeinstellungen/); assert.match(html, /In acht davon/);
});

test("die Quellentabelle nennt die Werte aus dem Modell", () => {
  const v = Object.fromEntries(SOURCES.map((s) => [s.name, s.value.replaceAll("\u00a0", " ")]));
  assert.ok(v["Nachfrage"].startsWith(`${DEFAULTS.growth * 100} %`)); assert.ok(v["KI"].startsWith(`${DEFAULTS.ai * 100} %`)); assert.ok(v["Festpreise"].startsWith(`${DEFAULTS.fixedPrice * 100} %`));
  assert.equal(v["Vergütung"], "69, 89, 108, 144 und 203 Tsd. €"); assert.deepEqual(DEFAULTS.pay, [69, 89, 108, 144, 203]);
  assert.equal(v["Zeit bis zur nächsten Stufe"], "3, 3, 3 und 4 Jahre"); assert.deepEqual(DEFAULTS.stay, [3, 3, 3, 4]);
  for (const s of SOURCES) { assert.ok(s.kind); if (!s.links) assert.match(s.kind, /Annahme|Berechnet/); }
});

test("Sprungziele, Dateien und Kennzeichnung sind da", () => {
  const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]).concat(SOURCES.map((s) => s.id).filter(Boolean)));
  for (const [, id] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(id), id);
  for (const [, id] of js.matchAll(/\$\("([\w-]+)"\)/g)) assert.ok(ids.has(id), id);
  for (const f of ["icon.svg", "og.png", "robots.txt", "_headers", "fonts/mona-sans.woff2", "fonts/OFL.txt", "downloads/raute-oder-pyramide.xlsx"]) assert.ok(existsSync(new URL(f, root)), f);
  assert.match(html, /name="robots" content="noindex"/); assert.match(html, /nicht mit Capgemini abgestimmt/); assert.match(html, /Noch nicht geprüft/);
});

test("die Seite lädt nichts von fremden Servern", () => {
  assert.doesNotMatch(css, /https?:/); assert.doesNotMatch(html, /(src|<link[^>]*href)="https?:/); assert.doesNotMatch(js, /fetch\(|XMLHttp|sendBeacon/);
  assert.doesNotMatch(html, / style="/);
});
