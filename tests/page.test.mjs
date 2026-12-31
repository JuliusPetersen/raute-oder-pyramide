import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { BDU_PAY, facts, grid, swing, table } from "../scripts/facts.mjs";
import { GROWTH } from "../public/history.js";
import { DEFAULTS, SPANS, best, closeTo, isDiamond, simulate, spread, startShape } from "../public/model.js";
import { SOURCES } from "../public/sources.js";
const root = new URL("../public/", import.meta.url), read = (f) => readFileSync(new URL(f, root), "utf8");
const html = read("index.html"), js = read("app.js"), css = read("style.css");
const says = (text, where = html) => assert.ok(where.replace(/<[^>]+>/g, "").includes(text), "fehlt: " + text);

test("jede markierte Zahl im Text stimmt mit dem Modell überein", () => {
  const found = [...html.matchAll(/data-fact="(\w+)">([^<]+)</g)];
  assert.ok(found.length >= 10);
  for (const [, key, shown] of found) assert.equal(shown, String(facts[key]), key);
  assert.deepEqual([...new Set(found.map((f) => f[1]))].sort(), Object.keys(facts).sort());
});

test("der Blick auf 2031 verschiebt die Zahl für 2027 in keiner Grundeinstellung", () => {
  const rows = Object.values(table);
  assert.equal(rows.length, 10); says("zehn andere Grundeinstellungen");
  for (const x of rows) { assert.equal(x.ai31, 0); assert.ok(Math.min(x.growth, x.leave, x.ai27) >= facts.robustNow); }
  assert.equal(swing("ai31"), 0); assert.equal(facts.endLow, facts.endHigh); assert.ok(["growth", "leave", "ai27"].every((k) => swing(k) > 20));
  for (const k of ["hireable", "fixedPrice"]) assert.equal(swing(k), 0);
});

test("die Grenzen der Aussage sind vollständig genannt", () => {
  // Wo der Blick auf 2031 mehr als 1 Mio. Euro kostet, muss der Text es sagen: 5 bis 8 Prozent Wachstum, bei 4 erst ab dem genannten KI-Wert.
  for (const x of grid) if (x.cost > 1000) assert.ok((x.growth >= 5 && x.growth <= 8) || (x.growth === 4 && x.now >= facts.endFrom4), JSON.stringify(x));
  says("Bei 5 bis 8 Prozent Wachstum"); says(`Bei 4 Prozent passiert das erst ab ${facts.endFrom4} Prozent KI`);
});

test("der größte Streit ist nicht der teuerste", () => {
  const top = best(DEFAULTS), rows = ["growth", "leave", "ai27", "ai31"].map((key) => { const [low, high] = SPANS[key]; return { key, gap: high - low, cost: spread(DEFAULTS, { key, low, high }, top.hire).cost }; });
  const by = (k) => [...rows].sort((a, b) => b[k] - a[k]).map((r) => r.key);
  assert.equal(by("gap")[0], "ai31"); assert.equal(by("cost").at(-1), "ai31"); assert.ok(rows.filter((r) => r.key !== "ai31").every((r) => r.cost > closeTo(DEFAULTS)));
});

test("die beiden Zukünfte sehen so aus, wie es darunter steht", () => {
  const shapes = (ai31) => { const p = { ...DEFAULTS, ai31 }; return simulate(p, best(p).hire).map((r) => isDiamond(r.shape)); };
  assert.ok(shapes(0.1).every((x) => !x)); assert.deepEqual(shapes(0.65), [false, false, true, true, true, true, true, true]);
});

test("die Quellentabelle nennt die Werte aus dem Modell", () => {
  const v = Object.fromEntries(SOURCES.map((s) => [s.name, s.value.replaceAll("\u00a0", " ")]));
  assert.ok(v["Nachfrage"].startsWith(`${DEFAULTS.growth * 100} %`)); assert.ok(v["KI im Jahr 2027"].startsWith(`${DEFAULTS.ai27 * 100} %`)); assert.ok(v["KI bis 2031"].startsWith(`${DEFAULTS.ai31 * 100} %`));
  for (const [name, key] of [["Nachfrage", "growth"], ["Fluktuation ab 2027", "leave"], ["KI im Jahr 2027", "ai27"], ["KI bis 2031", "ai31"], ["Festpreise", "fixedPrice"], ["Near- und Offshore", "offshore"]]) assert.ok(v[name].endsWith(`Spanne ${SPANS[key][0]} bis ${SPANS[key][1]} %`), name); assert.ok(v["Festpreise"].startsWith(`${DEFAULTS.fixedPrice * 100} %`));
  assert.equal(v["Vergütung"], "61, 72, 90, 119 und 158 Tsd. €"); assert.deepEqual(DEFAULTS.pay, [61, 72, 90, 119, 158]);
  assert.match(SOURCES.find((s) => s.name === "Vergütung").note, /69, 89, 108, 144 und 203/); assert.deepEqual(BDU_PAY, [69, 89, 108, 144, 203]);
  for (const [name, o] of [["Vergütung", { pay: BDU_PAY }], ["Fluktuation", { attrition: [0.223, 0.171, 0.171, 0.128, 0.128] }]]) assert.ok(SOURCES.find((s) => s.name === name).note.replaceAll("\u00a0", " ").includes(`bleibt es bei ${Math.round(best({ ...DEFAULTS, ...o }).hire * 100)} %`), name);
  for (const passOn of [0, 1]) assert.equal(best({ ...DEFAULTS, passOn }).hire, best(DEFAULTS).hire);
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
  assert.equal(facts.backYear, 2023); says("mehr als 2 Millionen Euro"); says("mit Zukäufen"); says("von sieben Jahren");
});
