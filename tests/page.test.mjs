import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { BDU_PAY, draws, facts, from, grid, gridLate, robust, ruled, swing, table } from "../scripts/facts.mjs";
import { GROWTH } from "../public/history.js";
import { DEFAULTS, SPANS, best, closeTo, isDiamond, laterCost, simulate, spread, startShape } from "../public/model.js";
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
  for (const [name, o] of Object.entries(robust)) assert.equal(laterCost({ ...DEFAULTS, ...o, firstYear: .5 }) > 2000, name === "Bisher kein Wachstum", name);
  for (const x of rows) { assert.equal(x.ai31, 0); assert.ok(Math.min(x.growth, x.leave, x.ai27) >= facts.robustNow); }
  assert.equal(swing("ai31"), 0); assert.equal(facts.endLow, facts.endHigh); assert.ok(["growth", "leave", "ai27"].every((k) => swing(k) > 20));
  for (const k of ["hireable", "fixedPrice"]) assert.equal(swing(k), 0);
});

test("die Grenzen der Aussage sind vollständig genannt", () => {
  assert.equal(grid.length, 8 * 25 * 11); assert.equal(gridLate.length, grid.length); says(`${facts.cases} Kombinationen`);
  for (const g of [grid, gridLate]) { const low = g.filter((x) => x.growth <= 3.5 && x.leave <= 100); assert.equal(low.length, 8 * 5 * 11); assert.ok(low.every((x) => x.cost <= 2000)); }
  // Bei höchstens 4 Prozent Wachstum und höchstens der heutigen Fluktuation bleibt 2031 fast überall unwichtig. Die Ausnahmen beginnen dort, wo der Text sie nennt.
  const quiet = grid.filter((x) => x.growth <= 4 && x.leave <= 100), loud = quiet.filter((x) => x.cost > 2000);
  assert.ok(loud.length / quiet.length < 0.02, `${loud.length} von ${quiet.length}`);
  // Die genannten Grenzen halten auf ein Zehntel genau, geprüft mit eigener Suche über den ganzen Bereich.
  const cost = (o) => spread({ ...DEFAULTS, ...o }, { key: "ai31", low: SPANS.ai31[0], high: SPANS.ai31[1] }).cost, num = (x) => Number(x.replace(",", ".")), close = closeTo(DEFAULTS);
  const growth = Array.from({ length: 91 }, (_, i) => 3 + i / 10).filter((g) => cost({ growth: g / 100 }) > close); assert.equal(growth[0], num(facts.tightFrom)); assert.equal(growth.at(-1), num(facts.tightTo));
  const leave = Array.from({ length: 21 }, (_, i) => 100 + i).filter((l) => cost({ leave: l / 100 }) > close); assert.equal(leave[0], facts.leaveFrom); assert.equal(leave.at(-1), facts.leaveTo);
  const late = Array.from({ length: 91 }, (_, i) => 3 + i / 10).find((g) => cost({ growth: g / 100, firstYear: .5 }) > close); assert.equal(late, num(facts.midFrom)); assert.equal(Math.round(from(.05, .5) * 1000) / 10, late); assert.equal(Math.round(from(.05) * 1000) / 10, growth[0]);
  says(`zwischen ${facts.tightFrom} und ${facts.tightTo} Prozent Wachstum`); says(`auf ${facts.leaveFrom} bis ${facts.leaveTo} Prozent von heute`);
});

test("die Überschrift gilt für jedes bisherige Wachstum und jeden Starttermin", () => {
  says("Wächst die Einheit auf Dauer zwei Punkte langsamer, kann die Raute warten"); says("14 Annahmen"); assert.ok(laterCost({ ...DEFAULTS, growthLater: .05 }) > 2000);
  // Mindestens zwei Punkte langsamer, höchstens die heutige Fluktuation. Der Rest steht auf den Startwerten.
  let n = 0;
  for (let before = 0; before <= 12; before++) for (const less of [2, 3, 4, 6]) for (const firstYear of [1, .75, .5]) for (const leave of [.8, .9, 1]) for (const ai27 of [0, .05, .1]) {
    if (before - less < -2) continue;
    const cost = laterCost({ ...DEFAULTS, startGrowth: before / 100, growth: (before - less) / 100, firstYear, leave, ai27 }); n++;
    assert.ok(cost <= 2000, `${before} ${less} ${firstYear} ${leave} ${ai27} ${cost}`);
  }
  assert.ok(n > 1000);
  // Die Tabelle. Die Grenze liegt immer weniger als zwei Punkte unter dem bisherigen Wachstum.
  for (const before of [.03, .05, .08, .12]) for (const firstYear of [1, .5]) assert.ok(before - from(before, firstYear) < .02 && before > from(before, firstYear), `${before} ${firstYear}`);
  // 14 Annahmen zufällig. Die Regel ist deutlich besser als ihr Gegenteil, aber nicht immer richtig, und das steht dabei.
  assert.equal(draws.length, 8000); assert.ok(draws.filter(ruled).length > 500); assert.ok(facts.ruleShare > facts.restShare + 15 && facts.slowShare >= 90 && facts.fastShare < 60);
});

test("die Rechnung oben geht auf und nennt 2031 zu Recht nicht", () => {
  assert.equal(facts.work - facts.stay - facts.help, facts.lean); says("KI bis 2031 kommt in dieser Rechnung nicht vor");
  const cost = (key) => spread(DEFAULTS, { key, low: SPANS[key][0], high: SPANS[key][1] }).cost;
  assert.ok(cost("ai31") < 1); for (const k of ["growth", "leave", "ai27"]) assert.ok(cost(k) > closeTo(DEFAULTS));
  // Die Tabelle darunter. Umrandet sind im Januar nur 4,5 Prozent, zur Jahresmitte alles ab 4,5.
  for (const g of [0.5, 3, 4.5, 7.2, 12.2]) for (const firstYear of [1, .5]) {
    const p = { ...DEFAULTS, growth: g / 100, firstYear }, [a, b] = [0.1, 0.65].map((ai31) => best({ ...p, ai31 }).hire), apart = firstYear === 1 ? g === 4.5 : g >= 4.5;
    assert.equal(laterCost(p) > closeTo(p), apart, `${g} ${firstYear}`); assert.equal(Math.abs(a - b) > 0.03, apart, `${g} ${firstYear}`);
  }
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

test("Der Ablauf für die Sitzung folgt dem Geld und nennt die Leute an den Rändern", async () => {
  const { sheetWithAnswers, sheetWithoutAnswers, mailText } = await import("../public/session.js");
  const voices = [{ values: [2, null, 10, 65, 5], sure: [2] }, { values: [3, 100, null, 25, null], sure: [1] }, { values: [8, 95, 0, 10, 0], sure: [0] }], names = ["Test Delivery", "Test HR", "Test Vertrieb"];
  const talk = [{ key: "ai27", cost: 6700 }, { key: "growth", cost: 5300 }], rest = [{ key: "leave", cost: 900 }, { key: "ai31", cost: 0 }], mio = (x) => `${x / 1000} Mio. €`;
  const steps = sheetWithAnswers({ plan: "Plan.", voices, names, talk, rest, mio, close: 2000 });
  assert.equal(steps.length, 5);
  assert.match(steps[1][0], /^KI im Jahr 2027, daran hängen bis zu 6\.7 Mio/);
  assert.match(steps[1][1], /^Vertrieb sagt 0.%, Delivery sagt 10.%\. .*Eigene Zahlen hat Delivery\.$/);
  assert.match(steps[2][1], /^Delivery sagt .*Vertrieb sagt .*8/);
  assert.match(steps[3][0], /^Fluktuation und KI bis 2031 nur vorlesen/);
  assert.match(steps.at(-1)[0], /Beschluss/);
  assert.match(sheetWithAnswers({ plan: "", voices: [{ values: [1, null, null, null, null] }, { values: [1, null, null, null, null] }, { values: [9, null, null, null, null] }], names: ["A", "B", "C"], talk: [{ key: "growth", cost: 5000 }], rest: [], mio, close: 2000 })[1][1], /^A und B sagen .*C sagt .*niemand/);
  assert.match(sheetWithoutAnswers({ plan: "", first: { name: "Nachfrage", cost: 8500 }, later: true, mio })[1][0], /Nachfrage/);
  assert.match(mailText("https://beispiel.test/stimme.html"), /https:\/\/beispiel\.test\/stimme\.html/);
});
