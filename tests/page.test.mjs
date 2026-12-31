import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { facts, swing, table } from "../scripts/facts.mjs";
import { BDU_PAY } from "../scripts/facts.mjs";
import { GROWTH } from "../public/history.js";
import { DEFAULTS, SPANS, best, isDiamond, simulate, startShape } from "../public/model.js";
import { SOURCES } from "../public/sources.js";
const root = new URL("../public/", import.meta.url), read = (f) => readFileSync(new URL(f, root), "utf8");
const html = read("index.html"), js = read("app.js"), css = read("style.css");

test("jede markierte Zahl im Text stimmt mit dem Modell überein", () => {
  const found = [...html.matchAll(/data-fact="(\w+)">([^<]+)</g)];
  assert.ok(found.length >= 10);
  for (const [, key, shown] of found) assert.equal(shown, String(facts[key]), key);
  assert.deepEqual([...new Set(found.map((f) => f[1]))].sort(), Object.keys(facts).sort());
});

test("die Raute von 2031 verschiebt die Zahl für 2027 in keiner Grundeinstellung stark", () => {
  const rows = Object.values(table);
  assert.equal(rows.length, 10); assert.match(html, /zehn anderen Grundeinstellungen/);
  for (const x of rows) assert.ok(x.ai31 < Math.min(x.growth, x.leave), JSON.stringify(x));
  assert.equal(rows.filter((x) => x.ai27 >= 20 && x.ai27 > x.ai31).length, 9); assert.match(html, /KI im Jahr 2027 zählt in neun davon/);
  assert.ok(swing("ai31") <= 10 && swing("juniorPrice") === 0 && swing("fixedPrice") === 0 && ["growth", "leave", "ai27"].every((k) => swing(k) > 20));
});

test("Nachfrage und Fluktuation ab 2028 ändern die Zahl für 2027 nicht", () => {
  assert.equal(facts.laterPct, facts.bestPct);
});

test("die beiden Zukünfte sehen so aus, wie es darunter steht", () => {
  const shapes = (ai31) => { const p = { ...DEFAULTS, ai31 }; return simulate(p, best(p).hire).map((r) => isDiamond(r.shape)); };
  assert.ok(shapes(0.1).every((x) => !x)); assert.deepEqual(shapes(0.65), [false, false, true, true, true, true, true, true]);
});

test("die Quellentabelle nennt die Werte aus dem Modell", () => {
  const v = Object.fromEntries(SOURCES.map((s) => [s.name, s.value.replaceAll("\u00a0", " ")]));
  assert.ok(v["Nachfrage"].startsWith(`${DEFAULTS.growth * 100} %`)); assert.ok(v["KI im Jahr 2027"].startsWith(`${DEFAULTS.ai27 * 100} %`)); assert.ok(v["KI bis 2031"].startsWith(`${DEFAULTS.ai31 * 100} %`));
  for (const [name, key] of [["Nachfrage", "growth"], ["Fluktuation ab 2027", "leave"], ["KI im Jahr 2027", "ai27"], ["KI bis 2031", "ai31"], ["Festpreise", "fixedPrice"]]) assert.ok(v[name].endsWith(`Spanne ${SPANS[key][0]} bis ${SPANS[key][1]} %`), name); assert.ok(v["Festpreise"].startsWith(`${DEFAULTS.fixedPrice * 100} %`));
  assert.equal(v["Vergütung"], "61, 72, 90, 119 und 158 Tsd. €"); assert.deepEqual(DEFAULTS.pay, [61, 72, 90, 119, 158]);
  assert.match(SOURCES.find((s) => s.name === "Vergütung").note, /69, 89, 108, 144 und 203/); assert.deepEqual(BDU_PAY, [69, 89, 108, 144, 203]);
  assert.equal(facts.payRate, "90"); assert.equal(Math.round(best({ ...DEFAULTS, attrition: [0.223, 0.171, 0.171, 0.128, 0.128] }).hire * 100), 90);
  assert.equal(v["Heutige Form"], startShape(DEFAULTS).map((r) => Math.round(r.reduce((a, b) => a + b))).join(", ").replace(/, (\d+)$/, " und $1") + " Personen je Stufe");
  assert.deepEqual(DEFAULTS.attrition, [0.223, 0.171, 0.128, 0.128, 0.128]);
  for (const [year, g] of Object.entries(GROWTH)) assert.ok(v["Wachstum der Strategieberatung bei Capgemini"].includes((g * 100).toFixed(1).replace(".", ",") + " %"), year);
  assert.equal(v["Zeit bis zur nächsten Stufe"], "3, 3, 3 und 4 Jahre"); assert.deepEqual(DEFAULTS.stay, [3, 3, 3, 4]);
  for (const s of SOURCES) { assert.ok(s.kind); if (!s.links) assert.match(s.kind, /Annahme|Berechnet/); }
});

test("Sprungziele, Dateien und Kennzeichnung sind da", () => {
  const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]).concat(SOURCES.map((s) => s.id).filter(Boolean)));
  for (const [, id] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(id), id);
  for (const [, id] of js.matchAll(/\$\("([\w-]+)"\)/g)) assert.ok(ids.has(id), id);
  for (const f of ["icon.svg", "og.png", "robots.txt", "_headers", "fonts/mona-sans.woff2", "fonts/OFL.txt", "downloads/raute-oder-pyramide.xlsx"]) assert.ok(existsSync(new URL(f, root)), f);
  assert.match(html, /name="robots" content="noindex"/); assert.match(html, /nicht mit Capgemini abgestimmt/); assert.match(html, /Noch nicht geprüft/);
  const ballot = read("stimme.html"); assert.match(ballot, /content="noindex"/); assert.match(ballot, /Kein Produkt von Capgemini/);
  for (const f of ["vendor/pptxgen.bundle.js", "vendor/pptxgen-LICENSE.txt"]) assert.ok(existsSync(new URL(f, root)), f);
});

test("die Seite lädt nichts von fremden Servern", () => {
  assert.doesNotMatch(css, /https?:/); assert.doesNotMatch(html, /(src|<link[^>]*href)="https?:/); for (const code of [js, read("stimme.js"), read("slides.js"), read("answers.js"), read("history.js"), read("model.js")]) assert.doesNotMatch(code, /fetch\(|XMLHttp|sendBeacon|localStorage|https:\/\//);
  assert.doesNotMatch(read("stimme.html"), /(src|<link[^>]*href)="https?:| style="/);
  assert.doesNotMatch(html, / style="/);
});

test("der Rückblick im Text stimmt", () => {
  assert.equal(facts.backYear, 2023); assert.ok(GROWTH[2022] > 0.275 && GROWTH[2022] < 0.285 && GROWTH[2023] > 0.085 && GROWTH[2023] < 0.095);
  assert.match(html, /als das Wachstum von 28 auf 9 Prozent fiel/); assert.match(html, /enthalten Zukäufe/);
});
