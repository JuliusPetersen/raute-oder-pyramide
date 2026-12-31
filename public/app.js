import { DEFAULTS, LEVELS, START_YEAR, startShape, simulate, best, common, result, isDiamond, spread, stakes, SPANS } from "./model.js";
import { SOURCES } from "./sources.js";
import { QUESTIONS, MAX_ANSWERS, cleanLabel, read, write } from "./answers.js";
import { lookBack } from "./history.js";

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
  { key: "hireable", name: "Markt für Erfahrene", hint: "Wie viele Lücken ab Senior Consultant lassen sich von außen füllen?", min: 0, max: 100, step: 10 },
  { key: "juniorPrice", name: "Preis für Einstiegsarbeit", hint: "Was kostet ein Tag Einstiegsarbeit künftig?", min: 50, max: 110, step: 5, unit: " von heute" },
  { key: "fixedPrice", name: "Festpreise", hint: "Anteil am Umsatz, der nicht nach Aufwand abgerechnet wird", min: 0, max: 100, step: 5 }
].map((b) => ({ ...b, low: SPANS[b.key][0], high: SPANS[b.key][1], unit: b.unit || "" }));
const MAP_G = [-4, -1, 2, 5, 8, 11, 14, 17], MAP_A = [0, 5, 10, 15, 20, 25];
const NAMES = "ABCDEFGHIJ";
// Antworten in der Reihenfolge der Fragen: Nachfrage, Fluktuation, KI 2027, KI bis 2031.
const EXAMPLE = [{ values: [2, 105, 10, 65], name: "Beispiel Delivery" }, { values: [5, 100, 5, 25], name: "Beispiel HR" }, { values: [8, 95, 0, 10], name: "Beispiel Vertrieb" }];

const state = { beliefs: Object.fromEntries(BELIEFS.map((b) => [b.key, DEFAULTS[b.key]])), own: {}, hire: null, year: START_YEAR, voices: EXAMPLE, example: true };
readHash();
const params = () => ({ ...DEFAULTS, ...state.own, ...state.beliefs });
const view = (p, { values: [g, l, a, z] }) => ({ ...p, growth: g / 100, leave: l / 100, ai27: a / 100, ai31: Math.max(a, z) / 100 });
const called = (v, i) => v.name || `Antwort ${NAMES[i]}`;
const nearest = (list, x) => list.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a));

/* ---------- Punkte ---------- */
const PER_DOT = 5, ROWS = 5;
let circles = [];
function cohortHeads(p, rows, t) {
  // Wer aus dem Jahrgang 2027 ist im Jahr t noch da, und auf welcher Stufe?
  const out = [0, 0, 0, 0, 0];
  let x = rows[0].graduates, level = 0, inLevel = 0;
  for (let y = 0; y < t; y++) { x *= 1 - Math.min(1, p.attrition[level] * p.leave); if (++inLevel === p.stay[level]) { level++; inLevel = 0; } }
  out[level] = x;
  return out;
}
function drawDots(p, rows) {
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

/* ---------- Entscheidung ---------- */
const CLOSE = 1000; // Tsd. Euro, ab hier gilt eine Zahl als praktisch gleich gut
function band(p, top) {
  const near = (i) => i >= 0 && i <= 150 && top.total - result(p, i / 100) <= CLOSE;
  let lo = Math.round(top.hire * 100), hi = lo;
  while (near(lo - 1)) lo--;
  while (near(hi + 1)) hi++;
  return [lo / 100, hi / 100];
}
const heads = (x) => { const n = Math.round(x); return n === 0 ? "niemand" : n === 1 ? "1 Person" : num(n) + " Personen"; };
function drawDecision(p, rows, top) {
  const today = startShape(p)[0][0], hire = state.hire, loss = top.total - rows.at(-1).total;
  $("hire").value = Math.round(hire * 100);
  $("hire").setAttribute("aria-valuetext", pct(hire) + " von heute");
  $("hireOut").textContent = pct(hire);
  $("hireHeads").textContent = `2027 sind das ${num(rows[0].graduates)} Einsteiger, heute sind es ${num(today)} im Jahr.`;
  $("eLoss").textContent = loss < 50 ? "keiner" : mio(loss);
  const [lo, hi] = band(p, top);
  $("eBand").textContent = lo === hi ? pct(lo) : `${pct(lo)} bis ${pct(hi)}`;
  $("eBench").textContent = heads(rows[0].bench);
  $("eNext").textContent = num(rows[1].graduates);
  $("useBest").style.visibility = Math.round(hire * 100) === Math.round(top.hire * 100) ? "hidden" : "visible";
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
    const m = (moved[b.key] = spread(p, b, top.hire)), lo = Math.round(m.lo * 100), hi = Math.round(m.hi * 100);
    const s = $(id + "-s"), same = lo === hi;
    s.setAttribute("aria-label", same ? `Zwischen ${b.low} und ${b.high} Prozent bleibt die beste Zahl bei ${lo} Prozent` : `Zwischen ${b.low} und ${b.high} Prozent liegt die beste Zahl bei ${lo} bis ${hi} Prozent`);
    s.title = `Bei ${b.low} % ist die beste Zahl ${pct(m.first)}, bei ${b.high} % ist sie ${pct(m.last)}`;
    $(id + "-c").textContent = `Von ${b.low} bis ${b.high} %. ` + (m.cost < 50 ? "Ein Irrtum kostet nichts." : `Ein Irrtum kostet bis zu ${mio(m.cost)}.`);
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
const inCell = (v, g, a) => nearest(MAP_G, v.values[0]) === g && nearest(MAP_A, v.values[2]) === a;
function toggleVoice(g, a) {
  const b = state.beliefs, rest = state.voices.filter((v) => !inCell(v, g, a));
  if (rest.length < state.voices.length) state.voices = rest;
  else state.voices = [...state.voices, { values: [g, Math.round(b.leave * 100), a, Math.max(a, Math.round(b.ai31 * 100))], name: "" }].slice(-MAX_ANSWERS);
  state.example = false;
  schedule();
}
function drawMap(p) {
  for (const b of $("map").querySelectorAll("button")) {
    const g = +b.dataset.g, a = +b.dataset.a, q = { ...p, growth: g / 100, ai27: a / 100 }, top = best(q), step = tone(top.hire);
    const here = state.voices.map((v, i) => (inCell(v, g, a) ? NAMES[i] : "")).join("");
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
  const c = common(v.map((x) => view(p, x))), tops = c.tops.map((t) => t.hire);
  lastCommon = c;
  $("commonOut").textContent = pct(c.hire);
  $("commonText").textContent = v.length === 1 ? "Mit nur einer Antwort ist das ihre beste Zahl."
    : c.worst < CLOSE ? "Die Antworten liegen so nah beieinander, dass sich eine Debatte für 2027 nicht lohnt."
    : `Die besten Zahlen reichen von ${pct(Math.min(...tops))} bis ${pct(Math.max(...tops))}. Mit ${pct(c.hire)} verliert die Einheit höchstens ${mio(c.worst)}, egal wer recht behält.`;
  list.replaceChildren(...v.map((x, i) => el("li", {}, el("b", { text: NAMES[i] }), el("span", { text: `${called(x, i)}. Eigene beste Zahl ${pct(tops[i])}. ${c.losses[i] < 50 ? "Die gemeinsame Zahl kostet hier nichts." : `Die gemeinsame Zahl kostet hier ${mio(c.losses[i])}.`}` }))));
  c.stakes = v.length > 1 ? stakes(c.views) : [];
  drawAgenda(c.stakes);
  return c;
}
const asked = Object.fromEntries(QUESTIONS.map((q) => [q.key, q]));
const range = (s) => { const q = asked[s.key], [a, b] = [s.low, s.high].map((x) => q.say(Math.round(x * 100))); return a === b ? a : `${a.replace(/ von heute$/, "").replace(/ %$/, "")} bis ${b}`; };
const shift = (s) => Math.round(s.hi * 100) - Math.round(s.lo * 100);
const pointsText = (n) => `${num(n)} Punkt${n === 1 ? "" : "e"}`;
function drawAgenda(list) {
  const most = Math.max(CLOSE, ...list.map((s) => s.cost));
  $("agenda").replaceChildren(...list.map((s) => {
    const same = s.low === s.high, wait = s.cost < CLOSE;
    return el("li", wait ? { class: "wait" } : {},
      el("div", {}, el("strong", { text: asked[s.key].name }), el("span", { text: same ? `Alle sagen ${range(s)}` : range(s) })),
      el("div", { class: "track", "aria-hidden": "true" }, el("span", { style: `width:${Math.max(0.6, (s.cost / most) * 100)}%` })),
      el("p", { text: same ? "Darüber muss niemand reden." : `Verschiebt die Zahl um ${pointsText(shift(s))}, ein Irrtum kostet bis zu ${mio(s.cost)}.${wait ? " Das kann warten." : ""}` }));
  }));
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
// Unter 15 Punkten Ausschlag kann eine Annahme für 2027 warten.
const matters = (m) => Math.round((m.hi - m.lo) * 100) >= 15;
const WHO = { growth: "Vertrieb, Auftragsbestand und offene Angebote", leave: "HR, Kündigungen und Austrittsgespräche", ai27: "Projektleitungen, Stunden aus vergleichbaren Projekten", ai31: "niemand sicher, deshalb jedes Jahr neu fragen" };
let lastMemo = null;
function drawMemo(p, rows, top, c, moved) {
  const start = startShape(p), today = start[0][0], size = start.flat().reduce((x, y) => x + y, 0), b = state.beliefs, h = state.hire, now = rows.at(-1).total;
  const alt = (o) => pct(best({ ...p, ...o }).hire), points = (k) => Math.round((moved[k].hi - moved[k].lo) * 100);
  const own = Object.keys(state.own).length ? "mit eigenen Werten je Stufe" : "mit öffentlichen Werten je Stufe", day = new Date().toLocaleDateString("de-DE", { day: "numeric", month: "long", year: "numeric" });
  const P = (text, cls) => el("p", cls ? { text, class: cls } : { text }), H = (text) => el("h3", { text });
  const grid = (cls, head, short, body) => el("table", { class: cls }, el("thead", {}, el("tr", {}, ...head.map((t) => el("th", { scope: "col", text: t })))), el("tbody", {}, ...body.map((cells) => el("tr", {}, ...cells.map((text, i) => el("td", { text, "data-l": short[i] }))))));
  const loss = top.total - now, off = (d) => (Math.round((h + d) * 100) < 0 ? null : now - result(p, h + d));
  const side = [[-0.2, "weniger"], [0.2, "mehr"]].map(([d, w]) => [off(d), w]).filter(([x]) => x !== null && x > 0).map(([x, w]) => `20 Punkte ${w} kosten ${mio(x)}`);
  const ask = `Für 2027 stellen wir ${num(rows[0].graduates)} Absolventen je ${num(size)} Beraterinnen und Berater ein, heute sind es ${num(today)}. Das sind ${pct(h)} von heute. Über 2028 entscheiden wir neu.`;
  const byHand = `Wir rechnen mit ${b.growth ? `${pct(Math.abs(b.growth))} ${b.growth < 0 ? "weniger" : "mehr"}` : "gleich viel"} Projektarbeit, ${Math.round(b.leave * 100) === 100 ? "gleicher Fluktuation wie heute" : `einer Fluktuation von ${pct(b.leave)} des heutigen Werts`} und damit, dass KI 2027 schon ${pct(b.ai27)} der Einstiegsarbeit übernimmt. Die beste Zahl ist dann ${pct(top.hire)}. ${loss < 50 ? "Der Vorschlag entspricht ihr." : `Der Vorschlag kostet bis 2034 ${mio(loss)} gegenüber dieser Zahl.`}${loss < 50 && side.length ? ` ${join(side)}.` : ""}`;
  const next = "Mitte 2027 vergleichen wir diese Werte mit dem, was bis dahin eingetreten ist. Dann nehmen wir auch die Frage nach der Raute wieder auf und legen die Zahl für 2028 fest.";
  const kids = [H("Beschlussvorschlag"), P(ask, "ask"), H("Warum diese Zahl")];
  const notes = `Gerechnet ${own}. Verglichen wird der Deckungsbeitrag von 2027 bis 2034.`;
  let table, why = byHand, bars = BELIEFS.map((x) => [x.name, moved[x.key]]), barTitle = "Beste Zahl, wenn nur diese Annahme wandert, in Prozent der heutigen Einstellungen";
  if (c && !state.example && state.voices.length > 1) {
    const worst = Math.max(...c.views.map((v, k) => c.tops[k].total - result(v, h))), hires = c.tops.map((t) => t.hire);
    why = `Wir haben vorab ${["", "", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn"][state.voices.length]} Einschätzungen eingeholt. Daraus ergeben sich beste Zahlen von ${pct(Math.min(...hires))} bis ${pct(Math.max(...hires))}. Mit ${pct(h)} verliert die Einheit bis 2034 höchstens ${mio(worst)}, egal wer recht behält.${worst - c.worst > 50 ? ` Mit ${pct(c.hire)} wären es höchstens ${mio(c.worst)}.` : " Mit jeder anderen Zahl kann der Verlust größer werden."}`;
    bars = c.stakes.map((s) => [asked[s.key].name, s]); barTitle = "Beste Zahl, wenn nur die Antworten auf diese Frage wandern, in Prozent der heutigen Einstellungen";
    kids.push(P(why));
    const talk = c.stakes.filter((s) => s.cost >= CLOSE), rest = c.stakes.filter((s) => s.cost < CLOSE), name = (s) => asked[s.key].name;
    const close = talk.length ? `Zuerst klären wir ${name(talk[0])}. Daran hängen ${pointsText(shift(talk[0]))} und bis zu ${mio(talk[0].cost)}.${rest.length ? ` Für 2027 warten ${rest.length > 1 ? "können" : "kann"} ${join(rest.map(name))}.` : ""}` : "Die Antworten liegen so nah beieinander, dass die Zahl ohne lange Debatte feststehen kann.";
    const body = c.stakes.map((s) => [name(s), range(s), s.low === s.high ? "einig" : pointsText(shift(s)), s.low === s.high ? "nichts" : mio(s.cost), WHO[s.key]]);
    kids.push(H("Worüber wir reden müssen"), P(close), grid("talk", ["Frage", "Antworten", "Verschiebt die Zahl um", "Ein Irrtum kostet bis zu", "Wer es wissen kann"], ["", "Antworten", "Bewegt", "Kostet", "Quelle"], body), P(next));
    table = { title: talk.length ? `Zuerst reden wir über ${name(talk[0])}, daran hängen bis zu ${mio(talk[0].cost)}` : "Die Runde ist sich einig genug für einen Beschluss", head: ["Frage", "Antworten", "Verschiebt die Zahl um", "Ein Irrtum kostet bis zu", "Wer es wissen kann"], rows: body, widths: [2.2, 2.4, 2.2, 2.2, 3.1], close: `${rest.length && talk.length ? `Für 2027 warten ${rest.length > 1 ? "können" : "kann"} ${join(rest.map(name))}.` : ""}`.trim(), notes: "Je Frage wandern nur die Antworten auf diese Frage. Alle anderen stehen auf dem mittleren Wert der Runde." };
  } else {
    kids.push(P(why));
    const later = { ai31: "ob KI die Pyramide bis 2031 zur Raute macht", fixedPrice: "wie viel wir zum Festpreis verkaufen", juniorPrice: "was Einstiegsarbeit künftig kostet", hireable: "wie viele Erfahrene der Markt hergibt" };
    const keys = Object.keys(later), wait = keys.filter((k) => !matters(moved[k])), open = keys.filter((k) => matters(moved[k])), most = Math.max(1, ...wait.map(points));
    if (wait.length) kids.push(H("Was für 2027 warten kann"), P(`Für diese Zahl ist zweitrangig, ${join(wait.map((k) => later[k]))}. ${wait.length > 1 ? "Jede dieser Fragen" : "Diese Frage"} verschiebt sie für sich um höchstens ${num(most)} Prozentpunkt${most > 1 ? "e" : ""}. Für das Ergebnis zählt das trotzdem.${wait.includes("ai31") ? ` Das gilt für den Blick auf 2031 nur, solange sich die Runde für 2027 auf denselben KI-Wert einigt, hier ${num(b.ai27 * 100)}\u00a0Prozent.` : ""}`));
    if (open.length) kids.push(H("Was wir zusätzlich klären müssen"), P(`Bei diesen Annahmen zählt auch, ${join(open.map((k) => later[k]))}. Die Zahl verschiebt sich dadurch um bis zu ${num(Math.max(...open.map(points)))} Prozentpunkte.`));
    const g = b.growth - 0.03, l = b.leave > 1.05 ? 1 : 1.15, a = b.ai27 + 0.05;
    const body = [["Wachstum der Projektarbeit", pct(b.growth), WHO.growth, `Bei ${pct(g)} wären es ${alt({ growth: g })}`], ["Fluktuation, gemessen an heute", pct(b.leave), WHO.leave, `Bei ${pct(l)} wären es ${alt({ leave: l })}`], ["Einstiegsarbeit, die KI übernimmt", pct(b.ai27), WHO.ai27, `Bei ${pct(a)} wären es ${alt({ ai27: a })}`]];
    const head = ["Wert für 2027", "Annahme", "Woher er kommen kann", "Kommt es anders"];
    kids.push(H("Was wir vor der Sitzung abfragen"), grid("inputs", head, ["", "Annahme", "Quelle", "Sonst"], body), P(next));
    table = { title: "Diese drei Werte fragen wir vor der Sitzung ab", head, rows: body, widths: [3.8, 1.5, 3.8, 3], close: `Alle antworten einzeln, bevor wir darüber sprechen.${wait.includes("ai31") ? " KI bis 2031 fragen wir mit ab, für 2027 kann sie warten." : ""}`, notes: "Der Fragebogen dafür liegt auf der Seite mit dem Modell." };
  }
  kids.push(el("p", { class: "note", text: `Gerechnet ${own}, ohne interne Daten von Capgemini. Woher die Werte kommen können, ist ein Vorschlag. Stand ${day}.` }));
  $("memo").replaceChildren(...kids);
  lastMemo = { title: `Für 2027 schlagen wir ${num(rows[0].graduates)} Einstellungen je ${num(size)} Beraterinnen und Berater vor, ${pct(h)} von heute`, barTitle, bars: bars.map(([name, m]) => { const lo = Math.round(m.lo * 100), hi = Math.round(m.hi * 100); return { label: name, lo, hi }; }), points: [["Warum diese Zahl", why], ["Wie es weitergeht", next]], table, notes: `${notes} Balken: Es wandert immer nur eine Größe, alle anderen bleiben stehen.`, source: `Modellrechnung ${own}, ohne interne Daten von Capgemini. Stand ${day}.` };
}

/* ---------- Eigene Zahlen ---------- */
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
        if (c.key === "headcount" && cur[0] <= 0) { i.setCustomValidity("Im Einstieg muss mindestens eine Person sein."); i.reportValidity(); i.setCustomValidity(""); return; }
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
function schedule() { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; render(); }); } }

function readHash() {
  const q = new URLSearchParams(location.hash.slice(1));
  if (!q.has("a")) return;
  const vals = q.get("a").split("_").map(Number);
  if (vals.length === BELIEFS.length && vals.every((v, i) => v >= BELIEFS[i].min && v <= BELIEFS[i].max)) BELIEFS.forEach((b, i) => (state.beliefs[b.key] = vals[i] / 100));
  const h = Number(q.get("e")); if (q.has("e") && h >= 0 && h <= 150) state.hire = h / 100;
  if (!q.has("s")) return;
  state.example = false;
  state.voices = q.get("s").split("~").map((x) => { const [g, l, a, z, ...name] = x.split("_"); return { values: [g, l, a, z].map(Number), name: cleanLabel(name.join("_")) }; })
    .filter((v) => v.values.every((n, i) => n >= QUESTIONS[i].min && n <= QUESTIONS[i].max)).slice(0, MAX_ANSWERS);
}
function link() {
  const a = BELIEFS.map((b) => Math.round(state.beliefs[b.key] * 100)).join("_"), s = state.example ? "" : "&s=" + state.voices.map((v) => [...v.values, encodeURIComponent(v.name.replaceAll("~", " "))].join("_")).join("~");
  return `${location.origin}${location.pathname}#a=${a}&e=${Math.round(state.hire * 100)}${s}`;
}
async function copy(button, text, done, suffix = "") {
  const old = (button.dataset.label ??= button.textContent);
  try { await navigator.clipboard.writeText(text); button.textContent = done + suffix; }
  catch { window.prompt("Bitte kopieren", text); }
  setTimeout(() => (button.textContent = old), suffix ? 4500 : 2500);
}

buildBeliefs(); buildMap(); buildOwn(); buildSources(); drawBack();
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
$("resetOwn").addEventListener("click", () => { state.own = {}; state.hire = null; $("startGrowth").value = DEFAULTS.startGrowth * 100; buildOwn(); render(); });
$("startGrowth").addEventListener("change", (e) => { if (e.target.value === "" || !e.target.checkValidity()) { e.target.reportValidity(); return; } state.own.startGrowth = +e.target.value / 100; state.hire = null; refreshHeads(); render(); });
$("print").addEventListener("click", () => { document.body.classList.add("memo-only"); window.print(); });
addEventListener("afterprint", () => document.body.classList.remove("memo-only"));
$("share").addEventListener("click", (e) => copy(e.currentTarget, link(), "Link kopiert", Object.keys(state.own).length ? ", ohne die eigenen Werte je Stufe" : "")); // Eigene Werte können vertraulich sein und stehen nie im Link.
$("copyBallot").addEventListener("click", (e) => copy(e.currentTarget, new URL("stimme.html", location.href.split("#")[0]).href, "Link kopiert"));
$("fillPaste").addEventListener("click", () => { $("paste").value = EXAMPLE.map((v) => write([v.values[0] + 1, v.values[1], v.values[2], v.values[3]], v.name.replace("Beispiel", "Test"))).join("\n\n"); $("take").focus(); });
$("take").addEventListener("click", () => {
  const { good, bad } = read($("paste").value), kept = state.example ? [] : state.voices, id = (v) => v.values.join("/") + v.name;
  const fresh = good.filter((v) => !kept.some((k) => id(k) === id(v))), room = MAX_ANSWERS - kept.length, taken = fresh.slice(0, room);
  const said = [];
  if (taken.length) { state.voices = [...kept, ...taken]; state.example = false; $("paste").value = ""; said.push(`${taken.length === 1 ? "Eine Antwort" : taken.length + " Antworten"} übernommen.`); }
  else if (good.length && !fresh.length) said.push("Diese Antworten sind schon dabei.");
  else if (!bad && !good.length) said.push("Keine Antwort gefunden. Jede endet mit einer Zeile in eckigen Klammern.");
  if (fresh.length > room) said.push(`Mehr als ${MAX_ANSWERS} passen nicht.`);
  if (bad) said.push(`${bad === 1 ? "Eine Antwort ist" : bad + " Antworten sind"} unvollständig und ${bad === 1 ? "fehlt" : "fehlen"}.`);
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
let w = innerWidth;
addEventListener("resize", () => { if (innerWidth !== w) { w = innerWidth; schedule(); } });
render();
document.fonts?.ready.then(schedule);
