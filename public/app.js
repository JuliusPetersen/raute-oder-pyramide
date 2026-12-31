import { DEFAULTS, LEVELS, START_YEAR, startShape, simulate, best, nearBest, closeTo, common, result, isDiamond, median, laterCost, shortfall, spread, stakes, SPANS, whenLaterMatters } from "./model.js";
import { SOURCES } from "./sources.js";
import { QUESTIONS, MAX_ANSWERS, cleanLabel, parse, read, tokens, write } from "./answers.js";
import { lookBack } from "./history.js";
import { sheetWithAnswers, sheetWithoutAnswers, mailText } from "./session.js";

const $ = (id) => document.getElementById(id);
const num = (x, d = 0) => (Math.abs(x) < 0.5 / 10 ** d ? 0 : x).toLocaleString("de-DE", { minimumFractionDigits: d, maximumFractionDigits: d }).replace("-", "−");
const pct = (x) => num(Math.round(x * 100)) + "\u00a0%";
const mio = (x) => num(x / 1000, Math.abs(x) < 9950 ? 1 : 0) + "\u00a0Mio.\u00a0€";
const el = (tag, attrs = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) k === "text" ? (n.textContent = v) : k === "style" ? (n.style.cssText = v) : n.setAttribute(k, v);
  n.append(...kids);
  return n;
};
const three = (s) => [s[0], s[1] + s[2], s[3] + s[4]];

export const BELIEFS = [
  { key: "growth", name: "Nachfrage", hint: "Wie stark wächst die Projektarbeit pro Jahr? Das weiß der Vertrieb am ehesten.", min: -4, max: 17, step: 1 },
  { key: "leave", name: "Fluktuation", hint: "Wie viele gehen ab 2027, gemessen an heute? Dafür hat HR die Kündigungen.", min: 60, max: 140, step: 5, unit: " von heute" },
  { key: "ai27", name: "KI im Jahr 2027", hint: "Wie viel Einstiegsarbeit fällt schon 2027 weg? Das zeigen Stunden aus vergleichbaren Projekten.", min: 0, max: 30, step: 1 },
  { key: "ai31", name: "KI bis 2031", hint: "Wie viel Einstiegsarbeit fällt bis 2031 weg? Daran hängt, ob eine Raute entsteht.", min: 0, max: 80, step: 5 },
  { key: "offshore", name: "Near- und Offshore", hint: "Wie viel Einstiegsarbeit geht ab 2027 zusätzlich an Teams in anderen Ländern? Das legt ihr selbst fest.", min: 0, max: 40, step: 1 },
  { key: "hireable", name: "Markt für Erfahrene", hint: "Wie viele Lücken ab Senior Consultant lassen sich von außen füllen?", min: 0, max: 100, step: 10 },
  { key: "juniorPrice", name: "Preis für Einstiegsarbeit", hint: "Was kostet ein Tag Einstiegsarbeit künftig?", min: 50, max: 110, step: 5, unit: " von heute" },
  { key: "fixedPrice", name: "Festpreise", hint: "Anteil am Umsatz, der nicht nach Aufwand abgerechnet wird", min: 0, max: 100, step: 5 },
  { key: "firstYear", name: "Eintritt der Neuen", hint: "Wie viel vom ersten Jahr arbeiten neue Absolventen schon mit? 100 Prozent heißt, alle fangen im Januar an.", min: 25, max: 100, step: 5 }
].map((b) => ({ ...b, low: SPANS[b.key][0], high: SPANS[b.key][1], unit: b.unit || "" }));
const MAP_G = [-4, -1, 2, 5, 8, 11, 14, 17], MAP_A = [0, 5, 10, 15, 20, 25];
const NAMES = "ABCDEFGHIJ";
// Antworten in der Reihenfolge der Fragen: Nachfrage, Fluktuation, KI 2027, KI bis 2031, Near- und Offshore. null heißt ausgelassen, sure nennt die Fragen mit eigenen Zahlen.
const EXAMPLE = [{ values: [2, null, 10, 65, 5], sure: [2], name: "Beispiel Delivery" }, { values: [3, 100, 5, 25, null], sure: [1], name: "Beispiel HR" }, { values: [8, 95, 0, 10, 0], sure: [0], name: "Beispiel Vertrieb" }];

const state = { beliefs: Object.fromEntries(BELIEFS.map((b) => [b.key, DEFAULTS[b.key]])), own: {}, hire: null, year: START_YEAR, voices: EXAMPLE, example: true, signed: 0 };
readHash();
const params = () => ({ ...DEFAULTS, ...state.own, ...state.beliefs });
// Wer eine Frage auslässt, bekommt dort den mittleren Wert der anderen. Hat niemand geantwortet, gilt der Regler unten.
const views = (p) => {
  const mid = QUESTIONS.map((q, i) => { const a = state.voices.map((v) => v.values[i]).filter((x) => x !== null); return a.length ? median(a) / 100 : p[q.key]; });
  return state.voices.map((v) => { const o = { ...p }; QUESTIONS.forEach((q, i) => (o[q.key] = v.values[i] === null ? mid[i] : v.values[i] / 100)); o.ai31 = Math.max(o.ai27, o.ai31); return o; });
};
const called = (v, i) => v.name || `Antwort ${NAMES[i]}`;
const spans = (list) => join(list.map(([a, b]) => (a === b ? num(a * 100) : `${num(a * 100)} bis ${num(b * 100)}`))) + "\u00a0%";
const near = (p) => spans(nearBest(p));
const nearest = (list, x) => list.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a));

/* ---------- Punkte ---------- */
const ROWS = 5;
let circles = [], PER_DOT = 5;
function cohortHeads(p, rows, t) {
  // Wer aus dem Jahrgang 2027 ist im Jahr t noch da, und auf welcher Stufe?
  const out = [0, 0, 0, 0, 0];
  let x = rows[0].graduates, level = 0, inLevel = 0;
  for (let y = 0; y < t; y++) { x *= 1 - Math.min(1, p.attrition[level] * p.leave); if (++inLevel === p.stay[level]) { level++; inLevel = 0; } }
  out[level] = x;
  return out;
}
function drawDots(p, rows) {
  if (!$("yearsBox").open) return;
  // Bei anderer Größe steht ein Punkt für mehr oder weniger Leute, damit das Bild gleich bleibt.
  PER_DOT = Math.max(1, Math.round(startShape(p).flat().reduce((x, y) => x + y, 0) / 200));
  $("dotNote").textContent = PER_DOT === 1 ? "Ein Punkt ist eine Person." : `Ein Punkt sind ${num(PER_DOT)} Personen.`;
  const t = state.year - START_YEAR, box = $("dots"), W = Math.max(280, box.clientWidth);
  const heads = three(rows[t].shape), mine = three(cohortHeads(p, rows, t));
  const widest = Math.max(...rows.flatMap((r) => three(r.shape))) / PER_DOT / ROWS;
  const pitch = Math.min(21, (W - 8) / Math.max(25, Math.ceil(widest)));
  const band = ROWS * pitch + 40, H = band * 3;
  let svg = box.querySelector("svg");
  if (!svg) { svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"); svg.setAttribute("role", "img"); box.append(svg); }
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.setAttribute("height", H);
  svg.setAttribute("aria-label", `${state.year}: Einstieg ${num(heads[0])}, Mitte ${num(heads[1])}, Leitung ${num(heads[2])} Personen`);
  const spots = { d: [], p: [] };
  for (const l of [2, 1, 0]) {
    const n = Math.round(heads[l] / PER_DOT), own = Math.min(n, Math.round(mine[l] / PER_DOT)), cols = Math.ceil(n / ROWS), y0 = (2 - l) * band + 34;
    const order = Array.from({ length: cols }, (_, c) => c).sort((a, b) => Math.abs(a - (cols - 1) / 2) - Math.abs(b - (cols - 1) / 2) || a - b);
    for (let i = 0; i < n; i++) spots[i < own ? "d" : "p"].push([W / 2 + (order[Math.floor(i / ROWS)] - (cols - 1) / 2) * pitch, y0 + (ROWS - 1 - (i % ROWS)) * pitch]);
  }
  const all = [...spots.p.map((s) => ["p", ...s]), ...spots.d.map((s) => ["d", ...s])];
  const pools = { p: circles.filter((c) => c.kind === "p"), d: circles.filter((c) => c.kind === "d") };
  const next = [];
  for (const [kind, x, y] of all) {
    let c = pools[kind].shift();
    if (!c) { c = document.createElementNS("http://www.w3.org/2000/svg", "circle"); c.kind = kind; c.setAttribute("class", kind); svg.append(c); }
    c.setAttribute("r", pitch * 0.38); c.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    next.push(c);
  }
  [...pools.p, ...pools.d].forEach((c) => c.remove());
  circles = next;
  svg.querySelectorAll("text").forEach((n) => n.remove());
  ["Einstieg", "Mitte", "Leitung"].forEach((name, l) => {
    const tx = document.createElementNS("http://www.w3.org/2000/svg", "text");
    tx.setAttribute("x", 0); tx.setAttribute("y", (2 - l) * band + 16);
    const nr = document.createElementNS("http://www.w3.org/2000/svg", "tspan");
    nr.setAttribute("class", "n"); nr.textContent = "  " + num(heads[l]);
    tx.append(name, nr); svg.append(tx);
  });
  $("yearOut").textContent = state.year;
  $("shapeLine").textContent = isDiamond(rows[t].shape) ? "Eine Raute. In der Mitte sind mehr Leute als im Einstieg." : "Eine Pyramide. Im Einstieg sind mehr Leute als in der Mitte.";
}

/* ---------- Vorschlag ---------- */
function drawDecision(p, rows, top) {
  const hire = state.hire, loss = top.total - rows.at(-1).total, same = Math.round(hire * 100) === Math.round(top.hire * 100);
  $("hire").value = Math.round(hire * 100);
  $("hire").setAttribute("aria-valuetext", pct(hire) + " von heute");
  $("hireOut").textContent = pct(hire);
  $("hireNote").textContent = `Beste Zahl mit den Annahmen unten ${pct(top.hire)}, fast gleich gut ${near(p)}.${same ? "" : ` Dieser Vorschlag kostet bis 2034 ${loss < 50 ? "praktisch nichts" : mio(loss)}.`}`;
  $("useBest").hidden = same;
  if (document.activeElement !== $("size")) $("size").value = Math.round(startShape(p).flat().reduce((x, y) => x + y, 0));
}

/* ---------- Die Rechnung für 2027 ---------- */
// Oben auf der Seite, immer mit den Startwerten.
// Jedes Wachstum hat eine Quelle, außer den 4,5. Dort zählt die Raute auch bei Start im Januar, deshalb steht sie dabei.
const SCENES = [[0.005, "wie der deutsche Beratungsmarkt 2025", "Beratungsmarkt Deutschland 2025"], [0.03, "wie Capgemini 2026 in der Region mit Deutschland"], [0.045, "dazwischen"], [0.072, "wie es Managementberatungen für 2027 erwarten", "Beratungen, Erwartung für 2027"], [0.122, "wie die Strategieberatung von Capgemini 2026 weltweit, mit Zukäufen", "Strategie weltweit, mit Zukäufen"]];
const percent = (g) => num(g * 100, Number.isInteger(Math.round(g * 1000) / 10) ? 0 : 1) + "\u00a0%";
function drawStart() {
  const s = shortfall(DEFAULTS), today = startShape(DEFAULTS)[0][0];
  $("gapBar").replaceChildren(...[["stay", s.stay], ["help", s.help], ["open", s.open]].map(([cls, n]) => el("span", { class: cls, style: `flex:${n.toFixed(1)}` })));
  const close = closeTo(DEFAULTS), starts = [[1, "Start im Januar"], [0.5, "Start zur Jahresmitte"]];
  $("cases").replaceChildren(el("thead", {}, el("tr", {}, el("th", { scope: "col", rowspan: 2, text: "Wachstum 2027" }), ...starts.map(([, text]) => el("th", { scope: "colgroup", colspan: 2, class: "start", text }))),
    el("tr", {}, ...starts.flatMap(() => ["Pyra\u00admide", "Raute"].map((text, i) => el("th", { scope: "col", class: i ? "" : "start", text }))))),
    el("tbody", {}, ...SCENES.map(([growth, note]) => el("tr", growth === DEFAULTS.growth ? { class: "base" } : {}, el("th", { scope: "row" }, el("b", { text: percent(growth) }), el("span", { text: note })),
      ...starts.flatMap(([firstYear]) => { const q = { ...DEFAULTS, growth, firstYear }, apart = laterCost(q) > close; return [0.1, 0.65].map((ai31, i) => el("td", { class: `${i ? "" : "start"}${apart ? " apart" : ""}` }, el("span", { text: num(best({ ...q, ai31 }).hire * today) }))); })))));
}

/* ---------- Streit und Kosten ---------- */
// Links der Abstand der Antworten, rechts die Kosten. Sortiert nach Abstand, damit man sieht, ob die Kosten folgen.
function drawDuel(box, items, close) {
  const wide = Math.max(1, ...items.map((x) => x.gap)), dear = Math.max(close, ...items.map((x) => x.cost));
  box.replaceChildren(el("table", {}, el("thead", {}, el("tr", {}, ...["Abstand der Antworten", "Frage", "Ein Irrtum kostet bis zu"].map((text) => el("th", { scope: "col", text })))),
    el("tbody", {}, ...[...items].sort((a, b) => b.gap - a.gap || b.cost - a.cost).map((x) => el("tr", x.cost < close ? { class: "wait" } : {},
      el("td", { class: "gap" }, el("div", {}, el("span", { class: "says", text: x.gap ? points(x.gap) : "einig" }), el("span", { class: "bar", "aria-hidden": "true", style: `width:calc((100% - 92px) * ${(x.gap / wide).toFixed(3)})` }))),
      el("th", { scope: "row" }, el("b", { text: x.name }), el("span", { text: x.range }), ...(x.has ? [el("span", { class: "has", text: x.has })] : [])),
      el("td", { class: "cost" }, el("div", {}, el("span", { class: "bar", "aria-hidden": "true", style: `width:calc((100% - 92px) * ${(x.cost / dear).toFixed(3)})` }), el("span", { class: x.cost < 50 ? "says free" : "says", text: x.cost < 50 ? "nichts" : mio(x.cost) }))))))));
}

/* ---------- Annahmen ---------- */
function buildBeliefs() {
  const box = $("beliefs");
  for (const b of BELIEFS) {
    const id = "b-" + b.key;
    const input = el("input", { type: "range", id, min: b.min, max: b.max, step: b.step, "aria-describedby": id + "-h" });
    input.addEventListener("input", () => {
      const follow = atBest(), s = state.beliefs;
      s[b.key] = +input.value / 100;
      // Was 2027 wegfällt, ist 2031 immer noch weg.
      if (b.key === "ai27" && s.ai31 < s.ai27) s.ai31 = Math.ceil(s.ai27 * 20) / 20;
      if (b.key === "ai31" && s.ai27 > s.ai31) s.ai27 = s.ai31;
      if (follow) state.hire = null;
      schedule();
    });
    box.append(el("div", { class: "belief" },
      el("div", {}, el("label", { for: id, text: b.name }), el("p", { class: "hint", id: id + "-h", text: b.hint })),
      el("div", {}, el("output", { class: "val", id: id + "-v", for: id }), input),
      el("div", {}, el("div", { class: "swing", id: id + "-s", role: "img" }), el("p", { class: "hint cost", id: id + "-c" }))));
  }
}
let lastTop = null, lastCommon = null;
const atBest = () => state.hire === null || (lastTop && Math.round(state.hire * 100) === Math.round(lastTop.hire * 100));
function drawBeliefs(p, top) {
  const moved = {};
  const X = (h) => (h / 1.1) * 100;
  for (const b of BELIEFS) {
    const id = "b-" + b.key, v = Math.round(state.beliefs[b.key] * 100);
    $(id).value = v; $(id + "-v").textContent = num(v) + "\u00a0%" + b.unit; $(id).setAttribute("aria-valuetext", num(v) + " Prozent");
    const m = (moved[b.key] = spread(p, b)), lo = Math.round(m.lo * 100), hi = Math.round(m.hi * 100);
    const s = $(id + "-s"), same = lo === hi;
    s.setAttribute("aria-label", same ? `Zwischen ${b.low} und ${b.high} Prozent bleibt die beste Zahl bei ${lo} Prozent` : `Zwischen ${b.low} und ${b.high} Prozent liegt die beste Zahl bei ${lo} bis ${hi} Prozent`);
    s.title = `Bei ${b.low} % ist die beste Zahl ${pct(m.first)}, bei ${b.high} % ist sie ${pct(m.last)}`;
    $(id + "-c").textContent = `Von ${b.low} bis ${b.high} %. ` + (m.cost < 50 ? (b.key === "offshore" ? "" : "Ein Irrtum kostet nichts.") : `${b.key === "offshore" ? "Das zu übersehen" : "Ein Irrtum"} kostet bis zu ${mio(m.cost)}.`);
    const left = X(Math.min(m.lo, 1.1)), right = X(Math.min(m.hi, 1.1));
    const kids = [el("span", { class: "bar", style: `left:${left}%;width:${Math.max(0, right - left)}%` })];
    if (same) kids.push(el("span", { class: "end", style: `right:calc(${100 - left}% + 10px)`, text: `bleibt bei ${lo}` }));
    else {
      kids.push(el("span", { class: "end", style: `right:calc(${100 - left}% + 8px)`, text: String(lo) }));
      kids.push(right > 88 && right - left > 12 ? el("span", { class: "end in", style: `right:calc(${100 - right}% + 8px)`, text: String(hi) }) : el("span", { class: "end", style: `left:calc(${right}% + 8px)`, text: String(hi) }));
    }
    s.replaceChildren(...kids);
  }
  return moved;
}

/* ---------- Karte und Stimmen ---------- */
// Feste Stufen statt Verlauf, damit jede Zahl auf ihrem Feld gut lesbar bleibt.
const STEPS = [[0.3, "#ece9f8"], [0.45, "#cfc9ee"], [0.6, "#aba2e2"], [0.75, "#6457c4"], [0.9, "#453a9f"], [Infinity, "#2a2263"]];
const tone = (h) => STEPS.findIndex(([limit]) => h < limit);
function buildMap() {
  const head = el("tr", {}, el("th", { scope: "col", text: "KI 2027" }), ...MAP_G.map((g) => el("th", { scope: "col", text: (g > 0 ? "+" : "") + num(g) + " %" })));
  const body = [...MAP_A].reverse().map((a) => el("tr", {}, el("th", { scope: "row", text: a + " %" }), ...MAP_G.map((g) => {
    const b = el("button", { type: "button", "data-g": g, "data-a": a });
    b.addEventListener("click", () => toggleVoice(g, a));
    return el("td", {}, b);
  })));
  $("map").append(el("thead", {}, head), el("tbody", {}, ...body));
}
const inCell = (v, g, a) => nearest(MAP_G, v.growth * 100) === g && nearest(MAP_A, v.ai27 * 100) === a;
function toggleVoice(g, a) {
  // Die erfundenen Beispiele verschwinden mit der ersten echten Eingabe.
  const b = state.beliefs, kept = state.example ? [] : state.voices, at = state.example ? -1 : views(params()).findLastIndex((v) => inCell(v, g, a));
  if (at < 0 && kept.length >= MAX_ANSWERS) { $("pasteState").textContent = `Mehr als ${MAX_ANSWERS} Antworten passen nicht. Bitte erst eine entfernen.`; return; }
  state.voices = at < 0 ? [...kept, { values: [g, Math.round(b.leave * 100), a, Math.max(a, Math.round(b.ai31 * 100)), Math.round(b.offshore * 100)], sure: [], name: "" }] : kept.filter((_, i) => i !== at);
  state.example = false;
  schedule();
}
function drawMap(p) {
  const at = views(p);
  for (const b of $("map").querySelectorAll("button")) {
    const g = +b.dataset.g, a = +b.dataset.a, q = { ...p, growth: g / 100, ai27: a / 100 }, top = best(q), step = tone(top.hire);
    const here = at.map((v, i) => (inCell(v, g, a) ? NAMES[i] : "")).join("");
    b.style.background = STEPS[step][1]; b.style.color = step < 3 ? "#1d1842" : "#fff";
    b.replaceChildren(num(top.hire * 100));
    if (here) b.append(el("span", { class: "tag", text: here }));
    b.setAttribute("aria-pressed", Boolean(here));
    b.setAttribute("aria-label", `Wachstum ${num(g)} Prozent, KI 2027 ${a} Prozent, beste Zahl ${pct(top.hire)}${here ? ", Antwort " + [...here].join(" und ") : ""}`);
  }
}
function drawVoices(p) {
  const v = state.voices, list = $("voiceList");
  $("clearVoices").hidden = $("useCommon").hidden = !v.length;
  $("exampleNote").hidden = !state.example;
  $("agendaBox").hidden = v.length < 2;
  if (!v.length) { $("commonOut").textContent = "offen"; $("commonText").textContent = "Noch keine Antwort. Ein Klick auf ein Feld setzt die erste."; list.replaceChildren(); return null; }
  const c = common(views(p), state.signed), tops = c.tops.map((t) => t.hire), close = closeTo(p), today = startShape(p)[0][0];
  lastCommon = c;
  c.stakes = v.length > 1 ? stakes(c.views) : [];
  const low = Math.min(...tops), high = Math.max(...tops), calm = c.stakes.every((s) => s.cost < close);
  $("commonOut").textContent = pct(c.hire);
  $("commonText").textContent = v.length === 1 ? "Mit nur einer Antwort ist das ihre beste Zahl."
    : `${low === high ? `Alle Antworten ergeben ${pct(low)}.` : `Einzeln reichen die besten Zahlen von ${pct(low)} bis ${pct(high)}.`} Mit ${pct(c.hire)} verliert die Einheit ${risk(c.worst)}, wenn eine der ${LITTLE[v.length]} Antworten ganz stimmt. Fast gleich gut sind ${spans(c.range)}.${calm ? "" : bound(c)}${calm ? " Eine lange Debatte lohnt sich nicht." : ""}`;
  if (state.signed) $("commonText").textContent += c.hire <= state.signed ? " Damit ist die Zahl schon vergeben." : ` Davon sind ${pct(state.signed)} vergeben, offen sind noch ${num((c.hire - state.signed) * today)} Einstellungen.`;
  list.replaceChildren(...v.map((x, i) => el("li", {}, el("b", { text: NAMES[i] }), el("span", { text: `${called(x, i)}. Beste Zahl ${pct(tops[i])}, fast gleich gut ${near(c.views[i])}. ${c.losses[i] < 50 ? "Die gemeinsame Zahl kostet hier nichts." : `Die gemeinsame Zahl kostet hier ${mio(c.losses[i])}.`}` }), removeButton(i))));
  drawAgenda(c.stakes, close);
  return c;
}
function removeButton(i) {
  const b = el("button", { type: "button", class: "remove", "aria-label": `Antwort ${NAMES[i]} entfernen`, text: "entfernen" });
  b.addEventListener("click", () => { state.voices = state.voices.filter((_, k) => k !== i); state.example = false; schedule(); });
  return b;
}
const risk = (x) => (x < 50 ? "praktisch nichts" : `höchstens ${mio(x)}`);
const asked = Object.fromEntries(QUESTIONS.map((q) => [q.key, q]));
const between = (q, a, b) => (a === b ? q.say(a) : `${q.say(a).replace(/ von heute$/, "").replace(/ %$/, "")} bis ${q.say(b)}`);
const range = (s) => between(asked[s.key], Math.round(s.low * 100), Math.round(s.high * 100));
const LITTLE = ["", "", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn"];
const name = (s) => asked[s.key].name;
const points = (x) => { const n = Math.max(1, Math.round(x)); return `${num(n)} Punkt${n === 1 ? "" : "e"}`; };
// Bei der Fluktuation zählen echte Prozentpunkte im Einstieg, nicht Prozent vom heutigen Wert. Sonst sähe der Abstand viermal so groß aus.
const gap = (s, p) => Math.round((s.high - s.low) * (s.key === "leave" ? p.attrition[0] : 1) * 1000) / 10;
const sureOf = (s) => { const i = QUESTIONS.findIndex((q) => q.key === s.key); return state.voices.map((v, k) => (v.sure?.includes(i) ? called(v, k).replace(/^(Test|Beispiel) /, "") : null)).filter(Boolean); };
// Die Zahl liegt zwischen den beiden Antworten, die am weitesten auseinander sind. Wie viele Leute dasselbe sagen, spielt keine Rolle.
const bound = (c) => (c.ruling.length < 2 ? "" : ` Die Zahl hängt an ${join(c.ruling.map((i) => called(state.voices[i], i)))}. Mehrheiten zählen dabei nicht.`);
function drawAgenda(list, close) {
  if (!list.length) return;
  const p = params();
  drawDuel($("agenda"), list.map((s) => ({ name: name(s), gap: gap(s, p), range: range(s), cost: s.cost, has: sureOf(s).length ? `Zahlen von ${join(sureOf(s))}` : "" })), close);
  $("agendaText").textContent = compare(list, close, p);
}
// Sagt in Worten, ob der größte Abstand auch der teuerste ist.
function compare(list, close, p) {
  const dear = list[0], far = [...list].sort((a, b) => gap(b, p) - gap(a, p))[0];
  if (dear.cost < close) return "Keine der Fragen kostet genug, um lange darüber zu reden.";
  if (dear.key === far.key || gap(dear, p) === gap(far, p)) return `Am meisten hängt an der Frage ${name(dear)}. Dort liegen die Antworten auch am weitesten auseinander.`;
  return `Am weitesten liegen die Antworten bei der Frage ${name(far)} auseinander. Mehr Geld hängt aber an der Frage ${name(dear)}, nämlich bis zu ${mio(dear.cost)}.`;
}

/* ---------- Zwei Zukünfte ---------- */
function drawShapes(id, over) {
  const p = { ...DEFAULTS, ...over }, rows = simulate(p, best(p).hire), today = startShape(p)[0][0];
  $(id).replaceChildren(...rows.map((r) => {
    const s = three(r.shape), k = 60 / 740, dia = isDiamond(r.shape);
    const bars = [2, 1, 0].map((l, i) => `<rect x="${(30 - (s[l] * k) / 2).toFixed(1)}" y="${i * 31}" width="${(s[l] * k).toFixed(1)}" height="28" rx="3" fill="${l === 0 ? "#5b4fc0" : "#a59ddd"}"/>`).join("");
    const box = el("div", dia ? { class: "is-dia" } : {});
    box.innerHTML = `<svg viewBox="0 0 60 92" role="img" aria-label="${r.year}: Einstieg ${num(s[0])}, Mitte ${num(s[1])}, Leitung ${num(s[2])}, ${dia ? "Raute" : "Pyramide"}">${bars}</svg><span>${r.year}</span><span class="pc">${pct(r.graduates / today)}</span><span>${dia ? "Raute" : "&nbsp;"}</span>`;
    return box;
  }));
}

/* ---------- Rückblick ---------- */
function drawBack() {
  const rows = lookBack(), most = Math.max(...rows.map((r) => r.cost));
  $("back").append(el("thead", {}, el("tr", {}, ...["Jahr", "Wachstum", "Geplant wie im Vorjahr", "Richtig gewesen", "Kosten des Irrtums"].map((t) => el("th", { scope: "col", text: t })))),
    el("tbody", {}, ...rows.map((r) => el("tr", {}, el("th", { scope: "row", text: r.year === 2026 ? "2026, bis September" : String(r.year) }), el("td", { text: num(r.growth * 100, 1) + "\u00a0%" }), el("td", { text: pct(r.planned) }), el("td", { text: pct(r.right) }),
      el("td", { class: "cost-cell" }, el("span", { class: "cost-bar", style: `width:${(r.cost / most) * 55}%` }), el("span", { text: mio(r.cost) }))))));
}

/* ---------- Vorlage ---------- */
const join = (a) => (a.length > 1 ? a.slice(0, -1).join(", ") + " und " + a.at(-1) : a[0]);
const WHO = { growth: "Vertrieb, Auftragsbestand und offene Angebote", leave: "HR, Kündigungen und Austrittsgespräche", ai27: "Projektleitungen, Stunden aus vergleichbaren Projekten", offshore: "Entscheidet das Executive Committee", ai31: "Weiß niemand sicher, jedes Jahr neu fragen", firstYear: "HR, geplante Startmonate" };
const CHECK = { growth: "Vertrieb", leave: "HR", ai27: "Projektleitungen", offshore: "Executive Committee", ai31: "CEO Office", firstYear: "HR" };
const invented = () => state.voices.some((v) => /^(Test|Beispiel) /.test(v.name));
let lastMemo = null;
// Die Suche dauert länger als alles andere. Beim Ziehen eines Reglers läuft sie deshalb erst, wenn er stillsteht.
let zoneKey = null, zoneNow = { memo: "", slide: "" }, zoneTimer = 0;
function zoneText(p) {
  const key = JSON.stringify(p);
  if (key === zoneKey) return zoneNow;
  const find = () => {
    const tenth = (x) => num(x * 100, Math.round(x * 1000) % 10 ? 1 : 0), late = { ...p, firstYear: 0.5 }, already = p.firstYear > 0.5 && laterCost(late) > closeTo(p);
    const { growth, leave } = whenLaterMatters(p), then = already || p.firstYear <= 0.5 ? null : whenLaterMatters(late);
    const span = (b, show) => (b[2] ? `ab ${show(b[0])}` : b[0] === b[1] ? show(b[0]) : `${show(b[0])} bis ${show(b[1])}`);
    const now = [growth && `${span(growth, tenth)}\u00a0% Wachstum`, leave && `${span(leave, (x) => num(x * 100))}\u00a0% Fluktuation`].filter(Boolean).join(" oder ");
    const least = Math.min(...[growth, then && then.growth].filter(Boolean).map((b) => b[0])), risky = leave || (then && then.leave);
    zoneKey = key;
    zoneNow = {
      memo: [now && `Die Raute zählt erst bei ${now}.`, already ? "Fangen die Neuen erst zur Jahresmitte an, zählt sie schon jetzt." : then && then.growth ? `Fangen die Neuen erst zur Jahresmitte an, zählt sie ab ${tenth(then.growth[0])}\u00a0% Wachstum. Bisher waren es ${tenth(p.startGrowth)}\u00a0% im Jahr. Gemeint ist Wachstum, das auch nach 2027 so bleibt.` : ""].filter(Boolean).join(" "),
      slide: already ? ", solange alle im Januar anfangen" : [least < Infinity && `, solange wir ${least <= p.startGrowth ? `statt bisher ${tenth(p.startGrowth)}\u00a0% ` : ""}auf Dauer unter ${tenth(least)}\u00a0% wachsen`, risky && `${least < Infinity ? " und" : ", solange"} die Fluktuation nicht steigt`].filter(Boolean).join("")
    };
  };
  if (zoneKey === null) { find(); return zoneNow; }
  clearTimeout(zoneTimer); zoneTimer = setTimeout(() => { find(); render(); }, 250);
  return "";
}
function drawMemo(p, rows, top, c, moved) {
  const close = closeTo(p), matters = (m) => m.cost >= close, day = new Date().toLocaleDateString("de-DE", { day: "numeric", month: "long", year: "numeric" });
  const start = startShape(p), today = start[0][0], size = start.flat().reduce((x, y) => x + y, 0), b = state.beliefs, h = state.hire, heads = (x) => num(x * today);
  const alt = (o) => heads(best({ ...p, ...o }).hire), own = Object.keys(state.own).some((k) => k !== "total") ? "mit eigenen Werten je Stufe" : "mit öffentlichen Werten je Stufe";
  const P = (text, cls) => el("p", cls ? { text, class: cls } : { text }), H = (text) => el("h3", { text });
  const grid = (cls, head, body, hot = -1) => el("table", { class: cls }, el("thead", {}, el("tr", {}, ...head.map((t) => el("th", { scope: "col", text: t })))), el("tbody", {}, ...body.map((cells, k) => el("tr", k === hot ? { class: "hot" } : {}, ...cells.map((text, i) => el("td", { text, "data-l": i ? head[i] : "" }))))));
  const round = c && !state.example && state.voices.length > 1, fake = round && invented() ? " Enthält erfundene Testantworten." : "";

  const near_ = (round ? c.range : nearBest(p)).find(([x, y]) => x <= h && h <= y), band = near_ && near_[0] < near_[1] ? near_ : null;
  const ask = `Für 2027 planen wir mit ${heads(h)} Absolventen bei ${num(size)} Beraterinnen und Beratern, heute sind es ${num(today)}. Endgültig entscheiden wir, wenn die Werte unten geprüft sind. Über 2028 entscheiden wir neu.${state.signed ? ` Unterschrieben sind schon ${heads(state.signed)}, offen ${h > state.signed ? `sind noch ${heads(h - state.signed)}` : "ist nichts mehr"}.` : ""}`;
  const next = "Mitte 2027 vergleichen wir diese Werte mit dem, was bis dahin eingetreten ist. Dann nehmen wir auch die Frage nach der Raute wieder auf und legen die Zahl für 2028 fest.";

  // Was kosten die anderen Möglichkeiten? Mit Antworten zählt der größte Verlust über alle, sonst der Abstand zur besten Zahl.
  const lossAt = round ? (x) => Math.max(...c.views.map((v, k) => c.tops[k].total - result(v, x))) : (x) => top.total - result(p, x);
  const choices = [[0, "Keine Einstellungen"], [band ? band[0] : h - 0.2, band ? "Untere Grenze der Spanne" : "20 Punkte weniger"], [h, "Vorschlag"], [band ? band[1] : h + 0.2, band ? "Obere Grenze der Spanne" : "20 Punkte mehr"], [1, "So viele wie heute"]].map(([x, n]) => [Math.round(x * 100), n])
    .filter(([x, n], i, a) => x >= 0 && x <= 150 && (i === 2 || (x !== a[2][0] && !(i % 2 && (Math.abs(x - 100) < 5 || x < 5))))).sort((x, y) => x[0] - y[0]);
  const lossHead = round ? "Größter Verlust bis 2034" : "Verlust bis 2034", hot = choices.findIndex(([, n]) => n === "Vorschlag");
  const options = { head: ["Möglichkeit", "Absolventen", "Von heute", lossHead], rows: choices.map(([x, n]) => { const loss = lossAt(x / 100); return [n, heads(x / 100), `${num(x)}\u00a0%`, loss < 50 ? "keiner" : mio(loss)]; }), hot };

  const kids = [H("Beschlussvorschlag"), P(ask, "ask")];
  let side, bars, barTitle, barNote = "", table, scenes = null, decide, sheet;
  const plan = `Für 2027 planen wir mit ${heads(h)} Absolventen${band ? `, die Spanne geht von ${heads(band[0])} bis ${heads(band[1])}` : ""}.`;
  if (round) {
    const worst = lossAt(h), hires = c.tops.map((t) => t.hire), low = Math.min(...hires), high = Math.max(...hires);
    const why = `${fake ? "Testlauf mit erfundenen Antworten. " : ""}Wir haben vorab ${LITTLE[state.voices.length]} Einschätzungen eingeholt. ${low === high ? `Alle ergeben ${pct(low)}.` : `Einzeln ergeben sie beste Zahlen von ${pct(low)} bis ${pct(high)}.`} Mit ${pct(h)} verliert die Einheit bis 2034 ${risk(worst)}, wenn eine davon ganz stimmt.${worst - c.worst > 50 ? ` Mit ${pct(c.hire)} wären es höchstens ${mio(c.worst)}.` : ` Fast gleich gut sind ${spans(c.range)}.`}`;
    const middle = { ...p, ...Object.fromEntries(["growth", "leave", "ai27", "offshore", "ai31"].map((k) => [k, median(c.views.map((v) => v[k]))])) };
    const talk = c.stakes.filter((s) => s.cost >= close), rest = c.stakes.filter((s) => s.cost < close);
    const later = rest.length ? ` Bis nach der Entscheidung ${rest.length > 1 ? "können die Fragen" : "kann die Frage"} ${join(rest.map(name))} warten.` : "";
    const first = talk.length ? `${compare(c.stakes, close, p)} Damit fangen wir an.${later}` : "Die Antworten liegen so nah beieinander, dass die Zahl ohne lange Debatte feststehen kann.";
    const says = (s) => (gap(s, p) ? points(gap(s, p)) : "einig"), costs = (s) => (s.cost < 50 ? "nichts" : mio(s.cost)), knows = (s) => (sureOf(s).length ? `${join(sureOf(s))} ${sureOf(s).length > 1 ? "haben" : "hat"} Zahlen` : WHO[s.key]);
    kids.push(H("Warum diese Zahl"), P(why), grid("options", options.head, options.rows, hot), H("Worüber wir reden müssen"), P(first), grid("talk", ["Frage", "Antworten", "Abstand", "Ein Irrtum kostet bis zu", "Wer es wissen kann"], c.stakes.map((s) => [name(s), range(s), says(s), costs(s), knows(s)])), P(next));
    side = { head: "Warum diese Zahl", text: why };
    scenes = { head: ["Wenn diese Antwort ganz stimmt", "Beste Zahl", "Verlust"], rows: state.voices.slice(0, 6).map((v, k) => { const loss = c.tops[k].total - result(c.views[k], h); return [called(v, k), heads(c.tops[k].hire), loss < 50 ? "keiner" : mio(loss)]; }) };
    sheet = sheetWithAnswers({ plan, voices: state.voices, names: state.voices.map(called), talk, rest, mio, close });
    bars = c.stakes.map((s) => [name(s), s]); barTitle = "So weit wandert die beste Zahl zwischen den Antworten auf diese Frage, in Prozent der heutigen Einstellungen"; barNote = "Die Balken gehen vom mittleren Wert der Runde aus. Der Vorschlag hält den größten Verlust klein und kann deshalb daneben liegen.";
    table = { title: talk.length ? `Zuerst ${name(talk[0])}, daran hängen bis zu ${mio(talk[0].cost)}` : "Die Runde ist sich einig genug für einen Beschluss", head: ["Frage", "Antworten", "Kostet bis zu", "Wer prüft", "Bis wann"], widths: [1.25, 1.3, 0.95, 1.2, 1.05],
      rows: c.stakes.map((s) => [name(s), range(s), costs(s), sureOf(s)[0] || CHECK[s.key], s.cost >= close ? "[Datum]" : "Mitte 2027"]), close: `${compare(c.stakes, close, p)}${talk.length ? later : ""}`, notes: "Gerechnet wird Frage für Frage mit allen Antworten der Runde. Bei den übrigen Fragen gilt so lange der mittlere Wert." };
    decide = [talk.length ? `Endgültig entscheiden wir am [Datum]. Bis dahin prüfen wir ${join(talk.map(name))}.` : "Endgültig entscheiden wir am [Datum].", "Über 2028 entscheiden wir Mitte 2027 neu.", ...(c.stakes.find((s) => s.key === "ai31").cost < close ? [`Die Raute kann warten${zoneText(middle).slide}.`] : [])];
  } else {
    const s = shortfall(p), fits = Math.abs(s.hires / today - top.hire) <= 0.015;
    const with_ = `Gerechnet ist mit ${b.growth ? `${pct(Math.abs(b.growth))} ${b.growth < 0 ? "weniger" : "mehr"}` : "gleich viel"} Projektarbeit, ${Math.round(b.leave * 100) === 100 ? "gleicher Fluktuation wie heute" : `einer Fluktuation von ${pct(b.leave)} des heutigen Werts`} und damit, dass KI 2027 schon ${pct(b.ai27)} der Einstiegsarbeit übernimmt. Fast gleich gut wie ${pct(top.hire)} sind ${near(p)}.`;
    const why = `2027 gibt es im Einstieg ${num(s.work)} Stellen. ${num(s.stay)} Leute sind dann noch da, ${num(s.help)} Stellen übernehmen Erfahrene. ${p.firstYear < 1 ? `Es fehlen also rund ${num(s.open)} Stellen. Neue arbeiten im ersten Jahr nur ${pct(p.firstYear)} der Zeit mit, das macht ${num(s.hires)} Absolventen.${fits ? "" : ` Bis 2034 gerechnet sind ${heads(top.hire)} besser.`}` : fits ? `Es fehlen also rund ${heads(top.hire)}.` : `Für 2027 allein fehlen also rund ${num(s.open)}. Bis 2034 gerechnet sind ${heads(top.hire)} besser.`}`;
    const later = { ai31: "ob KI die Pyramide bis 2031 zur Raute macht", fixedPrice: "wie viel wir zum Festpreis verkaufen", juniorPrice: "was Einstiegsarbeit künftig kostet", hireable: "wie viele Erfahrene der Markt hergibt" };
    const keys = Object.keys(later), wait = keys.filter((k) => !matters(moved[k])), open = keys.filter((k) => matters(moved[k]));
    // Nur wenn 2031 bei diesen Annahmen warten kann, lohnt die Frage, ab wann nicht mehr.
    const zone = matters(moved.ai31) ? { memo: "", slide: "" } : zoneText(p);
    kids.push(H("Warum diese Zahl"), P(`${why} ${with_}`), grid("options", options.head, options.rows, hot));
    if (wait.length) kids.push(H("Was für 2027 warten kann"), P(`Für die Einstellungen 2027 müssen wir nicht klären, ${join(wait.map((k) => later[k]))}. Ein Irrtum ${wait.length > 1 ? "über eine dieser Fragen" : "darüber"} kostet jeweils weniger als ${mio(close)}.${zone.memo ? ` ${zone.memo}` : ""}`));
    if (open.length) kids.push(H("Was wir zusätzlich klären müssen"), P(`Bei diesen Annahmen zählt auch, ${join(open.map((k) => later[k]))}. Ein Irrtum kostet bis zu ${mio(Math.max(...open.map((k) => moved[k].cost)))}.`));
    const g = b.growth > 0.06 ? b.growth - 0.04 : b.growth + 0.04, f = b.firstYear > 0.6 ? 0.5 : 1, l = b.leave > 1.05 ? 1 : 1.15, a = b.ai27 + 0.05, o = b.offshore + 0.05;
    const UNIT = { growth: " pro Jahr", leave: " von heute", ai27: " der Einstiegsarbeit", offshore: " zusätzlich", firstYear: " des ersten Jahres" };
    const need = [["growth", g], ["leave", l], ["ai27", a], ["offshore", o], ["firstYear", f]].map(([k, other]) => [k, BELIEFS.find((x) => x.key === k).name, pct(b[k]) + UNIT[k], pct(other), alt(k === "ai27" ? { ai27: other, ai31: Math.max(other, b.ai31) } : { [k]: other })]);
    kids.push(H("Was wir vor der Entscheidung prüfen"), grid("inputs", ["Wert für 2027", "Annahme", "Woher er kommen kann", "Kommt es anders"], need.map(([k, n, now, other, then]) => [n, now, WHO[k], `Bei ${other} sind es ${then}`])), P(next));
    const dear = need.map(([k, n]) => ({ name: n, cost: moved[k].cost })).sort((x, y) => y.cost - x.cost)[0];
    sheet = sheetWithoutAnswers({ plan, first: dear, later: !matters(moved.ai31), mio });
    side = { head: "Die Rechnung für 2027", sum: [["Stellen im Einstieg", num(s.work)], ["Einsteiger, die bleiben", "−\u2009" + num(s.stay)], ["Erfahrene, die aushelfen", "−\u2009" + num(s.help)], ["Es fehlen rund", num(p.firstYear < 1 ? s.open : fits ? top.hire * today : s.open)]], text: [p.firstYear < 1 ? `Neue arbeiten im ersten Jahr nur ${pct(p.firstYear)} der Zeit, das macht ${num(s.hires)}.` : "", fits ? "" : `Bis 2034 gerechnet sind ${heads(top.hire)} besser.`].filter(Boolean).join(" ") };
    bars = ["growth", "leave", "ai27", "offshore", "firstYear", "ai31"].map((k) => [BELIEFS.find((x) => x.key === k).name, moved[k]]); barTitle = "So weit wandert die beste Zahl, wenn sich nur diese Annahme ändert, in Prozent der heutigen Einstellungen";
    table = { title: "Fünf Werte prüfen wir, bevor wir endgültig entscheiden", head: ["Wert für 2027", "Annahme", "Wer prüft", "Bis wann"], widths: [1.45, 1.85, 1.45, 1.0], rows: need.map(([k, n, now]) => [n, now, CHECK[k], "[Datum]"]), close: `Alle antworten einzeln, bevor wir darüber sprechen.${wait.includes("ai31") ? " KI bis 2031 fragen wir mit ab, für 2027 kann sie warten." : ""}`, notes: "Der Fragebogen dafür liegt auf der Seite mit dem Modell. Zuständige sind ein Vorschlag, die Termine setzt das CEO Office." };
    decide = ["Endgültig entscheiden wir am [Datum], wenn die fünf Werte auf der nächsten Seite geprüft sind.", "Über 2028 entscheiden wir Mitte 2027 neu.",
      matters(moved.ai31) ? "Bis dahin klären wir auch, wie viel Einstiegsarbeit KI bis 2031 übernimmt. Bei diesen Annahmen zählt das schon für 2027." : `Die Raute kann warten${zone.slide}.`];
    scenes = { head: ["Wenn wir wachsen wie", "", "Absolventen"], rows: SCENES.filter(([g, , short]) => short && Math.abs(g - b.growth) > 0.01).map(([growth, , short]) => [short, percent(growth), heads(best({ ...p, growth }).hire)]) };
  }
  const other = { ...p, startGrowth: p.startGrowth > 0.03 ? 0.03 : 0.05 }, was = `Die ${num(today)} für heute sind gerechnet, mit ${pct(p.startGrowth)} Wachstum in den Jahren davor.${round ? "" : ` Mit ${pct(other.startGrowth)} wären es ${num(startShape(other)[0][0])} und der Vorschlag ${num(best(other).hire * startShape(other)[0][0])}.`}`;
  const source = `Modellrechnung ${own}, ohne interne Daten von Capgemini.${fake} Stand ${day}.`, whole = `Der gesamte Deckungsbeitrag von 2027 bis 2034 liegt im Modell bei ${mio(top.total)}.`;
  kids.push(el("p", { class: "note", text: `${source} ${was} ${whole} Zuständigkeiten sind ein Vorschlag.` }));
  $("memo").replaceChildren(...kids);
  $("sheet").replaceChildren(...sheet.map(([t, text]) => el("li", {}, el("strong", { text: t + "." }), " " + text)));
  const span = band ? `, Spanne ${heads(band[0])} bis ${heads(band[1])}` : "";
  const under = `Für ${num(size)} ${round ? `Beraterinnen und Berater, aus ${LITTLE[state.voices.length]} Einschätzungen` : `Leute bei ${pct(b.growth)} Wachstum${p.firstYear === 1 ? " und Start im Januar" : p.firstYear === 0.5 ? " und Start zur Jahresmitte" : ""}`}.${band ? ` Von ${heads(band[0])} bis ${heads(band[1])} kostet es bis 2034 höchstens ${mio(close)} mehr.` : ""}`;
  lastMemo = { under, was, scenes, barNote, title: `Für 2027 planen wir mit ${heads(h)} Absolventen, heute sind es ${num(today)}`, options, side, table, source, barTitle, mark: Math.round(h * 100), bars: bars.map(([label, m]) => ({ label, lo: Math.round(m.lo * 100), hi: Math.round(m.hi * 100) })),
    decide: [`Wir planen 2027 mit ${heads(h)} Absolventen${span}.`, ...decide],
    notes: `Ablauf der Sitzung\n${sheet.map(([t, text], i) => `${i + 1}. ${t}. ${text}`).join("\n")}\n\n${whole} ${round ? "Der größte Verlust gilt, wenn eine der Antworten ganz stimmt." : "Der Verlust misst den Abstand zur besten Zahl."}` };
}

/* ---------- Eigene Zahlen ---------- */
// Gehen oben weniger Leute, als die Einheit wächst oder schrumpft, wird die letzte Stufe unendlich groß.
const sound = (own) => { const p = { ...params(), ...own }; return p.attrition[4] + p.startGrowth >= 0.02; };
const TOO_FEW = "Die Fluktuation auf der letzten Stufe und das bisherige Wachstum müssen zusammen mindestens 2 Prozent ergeben.";
const refuse = (i, text) => { i.setCustomValidity(text); i.reportValidity(); i.setCustomValidity(""); };
const COLS = [
  { key: "headcount", name: "Personen heute", step: 1, min: 0, max: 100000, get: (p, l) => Math.round(startShape(p)[l].reduce((a, b) => a + b, 0)), scale: 1 },
  { key: "stay", name: "Jahre auf der Stufe", step: 1, min: 1, max: 8, scale: 1 },
  { key: "attrition", name: "Fluktuation in %", step: 0.1, min: 0, max: 60, scale: 100 },
  { key: "pay", name: "Vergütung in Tsd. €", step: 1, min: 20, max: 1000, scale: 1 },
  { key: "rate", name: "Tagessatz in €", step: 50, min: 100, max: 10000, scale: 1 },
  { key: "utilisation", name: "Auslastung in %", step: 1, min: 5, max: 100, scale: 100 }
];
// Stufen, wie Capgemini Invent sie auf der Karriereseite nennt. Bachelor starten als Associate Consultant, Master als Consultant.
const LONG = ["Associate Consultant und Consultant", "Senior Consultant", "Manager", "Senior Manager", "Director und Vice President"];
// Ohne eigene Köpfe folgt die Spalte „Personen heute“ der Fluktuation und dem bisherigen Wachstum.
function refreshHeads() {
  if (state.own.headcount) return;
  LEVELS.forEach((_, l) => (document.querySelector(`#own [data-k="headcount-${l}"]`).value = COLS[0].get(params(), l)));
}
function buildOwn() {
  // Auf der letzten Stufe steigt niemand mehr auf, dort gibt es keine Jahre.
  const show = (c, l) => +(c.get ? c.get(params(), l) : params()[c.key][l] * c.scale).toFixed(1);
  $("own").replaceChildren(el("thead", {}, el("tr", {}, el("th", { scope: "col", text: "Stufe" }), ...COLS.map((c) => el("th", { scope: "col", text: c.name })))),
    el("tbody", {}, ...LONG.map((_, l) => el("tr", {}, el("th", { scope: "row", text: LONG[l] }), ...COLS.map((c) => {
      if (c.key === "stay" && l === LEVELS.length - 1) return el("td", { class: "none", text: "offen" });
      const i = el("input", { type: "number", min: c.min, max: c.max, step: c.key === "stay" ? 1 : "any", value: show(c, l), "data-k": `${c.key}-${l}`, "aria-label": `${c.name}, ${LONG[l]}`, inputmode: "decimal" });
      i.addEventListener("change", () => {
        if (i.value === "" || !i.checkValidity()) { i.reportValidity(); return; }
        const cur = c.get ? LEVELS.map((_, k) => c.get(params(), k)) : [...params()[c.key]];
        cur[l] = +i.value / c.scale;
        if (c.key === "headcount" && cur[0] <= 0) return refuse(i, "Im Einstieg muss mindestens eine Person sein.");
        if (!sound({ [c.key]: cur })) return refuse(i, TOO_FEW);
        state.own[c.key] = cur; state.hire = null; refreshHeads(); schedule();
      });
      return el("td", {}, i);
    })))));
}
function drawYears(rows) {
  const head = ["Jahr", "Neue Einsteiger", "Einstieg", "Mitte", "Leitung", "Am Markt gesucht", "Ohne Projekt", "Deckungsbeitrag"];
  $("yearsTable").replaceChildren(el("thead", {}, el("tr", {}, ...head.map((t) => el("th", { scope: "col", text: t })))), el("tbody", {}, ...rows.map((r) => {
    const s = three(r.shape);
    return el("tr", {}, ...[r.year, num(r.graduates), num(s[0]), num(s[1]), num(s[2]), num(r.lateral.reduce((a, b) => a + b, 0)), num(r.bench), mio(r.margin)].map((t) => el("td", { text: t })));
  })));
}
function buildSources() {
  $("sources").append(el("thead", {}, el("tr", {}, ...["Größe", "Wert im Modell", "Quelle", "Art"].map((t) => el("th", { scope: "col", text: t })))),
    el("tbody", {}, ...SOURCES.map((s) => {
      const src = el("td"); src.append(s.note + " ");
      (s.links || []).forEach(([t, u], i) => { if (i) src.append(", "); src.append(el("a", { href: u, text: t })); });
      return el("tr", s.id ? { id: s.id } : {}, el("td", { text: s.name }), el("td", { text: s.value }), src, el("td", { text: s.kind }));
    })));
}

/* ---------- Ablauf ---------- */
function render() {
  const p = params(), top = best(p);
  lastTop = top;
  if (state.hire === null) state.hire = top.hire;
  const rows = simulate(p, state.hire);
  drawDots(p, rows); drawDecision(p, rows, top); drawMap(p);
  drawMemo(p, rows, top, drawVoices(p), drawBeliefs(p, top)); drawYears(rows);
  $("year").value = state.year; $("year").setAttribute("aria-valuetext", String(state.year));
}
let queued = false;
// In einem verdeckten Fenster gibt es keine neuen Bilder, dort rechnet die Seite über den Zeitgeber weiter.
function schedule() { if (!queued) { queued = true; (document.hidden ? setTimeout : requestAnimationFrame)(() => { queued = false; render(); }); } }

function readHash() {
  const q = new URLSearchParams(location.hash.slice(1));
  if (!q.has("a")) return false;
  const vals = q.get("a").split("_").map(Number);
  if (vals.length === BELIEFS.length && vals.every((v, i) => v >= BELIEFS[i].min && v <= BELIEFS[i].max)) BELIEFS.forEach((b, i) => (state.beliefs[b.key] = vals[i] / 100));
  const h = Number(q.get("e")); if (q.has("e") && h >= 0 && h <= 150) state.hire = h / 100;
  if (!q.has("s")) return true;
  state.example = false;
  state.voices = q.get("s").split("~").map((x) => { const parts = x.split("_"), n = QUESTIONS.length, answer = parse(parts.slice(0, n)); return answer && { ...answer, name: cleanLabel(parts.slice(n).join("_")) }; })
    .filter(Boolean).slice(0, MAX_ANSWERS);
  return true;
}
function link() {
  const a = BELIEFS.map((b) => Math.round(state.beliefs[b.key] * 100)).join("_"), s = state.example ? "" : "&s=" + state.voices.map((v) => [...tokens(v), encodeURIComponent(v.name.replaceAll("~", " "))].join("_")).join("~");
  return `${location.origin}${location.pathname}#a=${a}&e=${Math.round(state.hire * 100)}${s}`;
}
async function copy(button, text, done, suffix = "") {
  const old = (button.dataset.label ??= button.textContent);
  try { await navigator.clipboard.writeText(text); button.textContent = done + suffix; }
  catch { window.prompt("Bitte kopieren", text); }
  setTimeout(() => (button.textContent = old), suffix ? 4500 : 2500);
}

buildBeliefs(); buildMap(); buildOwn(); buildSources(); drawBack(); drawStart();
drawShapes("shapesStay", { ai31: 0.1 }); drawShapes("shapesTurn", { ai31: 0.65 });
let timer = null;
const stop = () => { clearInterval(timer); timer = null; $("play").textContent = "Jahre abspielen"; };
$("play").addEventListener("click", () => {
  if (timer) return stop();
  if (state.year === 2034) state.year = START_YEAR;
  $("play").textContent = "Anhalten"; render();
  timer = setInterval(() => { state.year++; const t = params(); drawDots(t, simulate(t, state.hire)); $("year").value = state.year; if (state.year >= 2034) stop(); }, 1100);
});
$("year").addEventListener("input", (e) => { stop(); state.year = +e.target.value; const p = params(); drawDots(p, simulate(p, state.hire)); e.target.setAttribute("aria-valuetext", e.target.value); });
$("hire").addEventListener("input", (e) => { state.hire = +e.target.value / 100; schedule(); });
$("useBest").addEventListener("click", () => { state.hire = null; render(); $("hire").focus(); });
$("resetBeliefs").addEventListener("click", () => { BELIEFS.forEach((b) => (state.beliefs[b.key] = DEFAULTS[b.key])); state.hire = null; render(); });
$("useCommon").addEventListener("click", () => { state.example = false; state.hire = lastCommon.hire; render(); $("h-vorlage").focus(); $("vorlage").scrollIntoView(); });
$("clearVoices").addEventListener("click", () => { state.voices = []; state.example = false; render(); });
$("resetOwn").addEventListener("click", () => { state.own = state.own.total ? { total: state.own.total } : {}; state.hire = null; $("startGrowth").value = DEFAULTS.startGrowth * 100; buildOwn(); render(); });
$("startGrowth").addEventListener("change", (e) => { if (e.target.value === "" || !e.target.checkValidity()) { e.target.reportValidity(); return; } if (!sound({ startGrowth: +e.target.value / 100 })) return refuse(e.target, TOO_FEW); state.own.startGrowth = +e.target.value / 100; state.hire = null; refreshHeads(); render(); });
$("signed").addEventListener("change", (e) => { if (e.target.value === "" || !e.target.checkValidity()) { e.target.reportValidity(); return; } state.signed = +e.target.value / 100; schedule(); });
$("size").addEventListener("change", (e) => {
  if (e.target.value === "" || !e.target.checkValidity()) { e.target.reportValidity(); return; }
  const n = +e.target.value, h = state.own.headcount;
  if (h) { const all = h.reduce((x, y) => x + y, 0); state.own.headcount = h.map((x) => (x / all) * n); }
  state.own.total = n; buildOwn(); schedule();
});
$("yearsBox").addEventListener("toggle", schedule);
$("print").addEventListener("click", () => { document.body.classList.add("memo-only"); window.print(); });
addEventListener("afterprint", () => document.body.classList.remove("memo-only"));
$("share").addEventListener("click", (e) => copy(e.currentTarget, link(), "Link kopiert", Object.keys(state.own).length || state.signed ? ", ohne eigene Werte und Verträge" : "")); // Eigene Werte können vertraulich sein und stehen nie im Link.
$("copyBallot").addEventListener("click", (e) => copy(e.currentTarget, mailText(new URL("stimme.html", location.href.split("#")[0]).href), "Mail kopiert"));
$("fillPaste").addEventListener("click", () => { $("paste").value = EXAMPLE.map((v) => write(v, v.name.replace("Beispiel", "Test"))).join("\n\n"); $("take").focus(); });
$("take").addEventListener("click", () => {
  const { good, bad } = read($("paste").value), kept = state.example ? [] : state.voices, id = (v) => [v.id, v.name, ...tokens(v)].join("|");
  const fresh = good.filter((v) => !kept.some((k) => id(k) === id(v))), room = MAX_ANSWERS - kept.length, taken = fresh.slice(0, room);
  const said = [];
  if (taken.length) { state.voices = [...kept, ...taken]; state.example = false; $("paste").value = ""; said.push(`${taken.length === 1 ? "Eine Antwort" : taken.length + " Antworten"} übernommen. Wer sie behalten will, kopiert unten den Link zu diesem Stand.`); }
  else if (good.length && !fresh.length) said.push("Diese Antworten sind schon dabei.");
  else if (!bad && !good.length) said.push("Keine Antwort gefunden. Jede endet mit einer Zeile in eckigen Klammern.");
  if (fresh.length > room) said.push(`Mehr als ${MAX_ANSWERS} passen nicht.`);
  if (bad) said.push(`${bad === 1 ? "Eine Antwort ist" : bad + " Antworten sind"} unvollständig und ${bad === 1 ? "fehlt" : "fehlen"}.`);
  const names = state.voices.map((v) => v.name).filter(Boolean), twice = [...new Set(names.filter((n, i) => names.indexOf(n) !== i))];
  if (twice.length) said.push(`${join(twice)} ${twice.length > 1 ? "kommen" : "kommt"} mehrfach vor. War eine Antwort nur eine Korrektur, bitte die alte entfernen.`);
  $("pasteState").textContent = said.join(" ");
  render();
});
$("deck").addEventListener("click", async (e) => {
  const b = e.currentTarget, old = (b.dataset.label ??= b.textContent);
  b.disabled = true; b.textContent = "Folien entstehen";
  try { const { buildDeck } = await import("./slides.js"); await (await buildDeck(lastMemo)).writeFile({ fileName: "einstellungen-2027.pptx" }); b.textContent = "Folien geladen"; }
  catch { b.textContent = "Hat nicht geklappt, bitte noch einmal"; }
  b.disabled = false; setTimeout(() => (b.textContent = old), 3000);
});
addEventListener("hashchange", () => { if (readHash()) render(); });
let w = innerWidth;
addEventListener("resize", () => { if (innerWidth !== w) { w = innerWidth; schedule(); } });
render();
document.fonts?.ready.then(schedule);
