import { DEFAULTS, LEVELS, START_YEAR, startShape, simulate, best, common, result, isDiamond, spread, SPANS } from "./model.js";
import { SOURCES } from "./sources.js";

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
  { key: "growth", name: "Nachfrage", hint: "Wie stark wächst die Projektarbeit pro Jahr? Das weiß der Vertrieb am ehesten.", min: -4, max: 12, step: 1 },
  { key: "leave", name: "Fluktuation", hint: "Wie viele gehen ab 2027, gemessen an heute? Dafür hat HR die Kündigungen.", min: 60, max: 140, step: 5, unit: " von heute" },
  { key: "ai27", name: "KI im Jahr 2027", hint: "Wie viel Einstiegsarbeit fällt schon 2027 weg? Das zeigen Stunden aus vergleichbaren Projekten.", min: 0, max: 30, step: 1 },
  { key: "ai31", name: "KI bis 2031", hint: "Wie viel Einstiegsarbeit fällt bis 2031 weg? Daran hängt, ob eine Raute entsteht.", min: 0, max: 80, step: 5 },
  { key: "hireable", name: "Markt für Erfahrene", hint: "Wie viele Lücken ab Senior Consultant lassen sich von außen füllen?", min: 0, max: 100, step: 10 },
  { key: "juniorPrice", name: "Preis für Einstiegsarbeit", hint: "Was kostet ein Tag Einstiegsarbeit künftig?", min: 50, max: 110, step: 5, unit: " von heute" },
  { key: "fixedPrice", name: "Festpreise", hint: "Anteil am Umsatz, der nicht nach Aufwand abgerechnet wird", min: 0, max: 100, step: 5 }
].map((b) => ({ ...b, low: SPANS[b.key][0], high: SPANS[b.key][1], unit: b.unit || "" }));
const MAP_G = [-3, -1, 1, 3, 5, 7, 9, 11], MAP_A = [0, 5, 10, 15, 20, 25];
const NAMES = "ABCDEF";
const EXAMPLE = [[1, 10], [5, 5], [9, 0]];

const state = { beliefs: Object.fromEntries(BELIEFS.map((b) => [b.key, DEFAULTS[b.key]])), own: {}, hire: null, year: START_YEAR, voices: EXAMPLE.map((v) => [...v]), example: true };
readHash();
const params = () => ({ ...DEFAULTS, ...state.own, ...state.beliefs });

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
function toggleVoice(g, a) {
  state.example = false;
  const i = state.voices.findIndex((v) => v[0] === g && v[1] === a);
  if (i >= 0) state.voices.splice(i, 1);
  else { if (state.voices.length >= NAMES.length) state.voices.shift(); state.voices.push([g, a]); }
  schedule();
}
function drawMap(p) {
  for (const b of $("map").querySelectorAll("button")) {
    const g = +b.dataset.g, a = +b.dataset.a, q = { ...p, growth: g / 100, ai27: a / 100 }, top = best(q), step = tone(top.hire);
    const voice = state.voices.findIndex((v) => v[0] === g && v[1] === a);
    b.style.background = STEPS[step][1]; b.style.color = step < 3 ? "#1d1842" : "#fff";
    b.replaceChildren(num(top.hire * 100));
    if (voice >= 0) b.append(el("span", { class: "tag", text: NAMES[voice] }));
    b.setAttribute("aria-pressed", voice >= 0);
    b.setAttribute("aria-label", `Wachstum ${num(g)} Prozent, KI 2027 ${a} Prozent, beste Zahl ${pct(top.hire)}${voice >= 0 ? ", Einschätzung " + NAMES[voice] : ""}`);
  }
}
function drawVoices(p) {
  const v = state.voices, list = $("voiceList");
  $("clearVoices").hidden = $("useCommon").hidden = !v.length;
  $("exampleNote").hidden = !state.example;
  if (!v.length) { $("commonOut").textContent = "offen"; $("commonText").textContent = "Noch keine Einschätzung. Ein Klick auf ein Feld setzt die erste."; list.replaceChildren(); return null; }
  const c = common(v.map(([g, a]) => ({ ...p, growth: g / 100, ai27: a / 100 }))), tops = c.tops.map((t) => t.hire);
  lastCommon = c;
  $("commonOut").textContent = pct(c.hire);
  $("commonText").textContent = v.length === 1 ? "Mit nur einer Einschätzung ist das ihre beste Zahl."
    : c.worst < CLOSE ? "Die Einschätzungen liegen so nah beieinander, dass sich eine Debatte für 2027 nicht lohnt."
    : `Die Einschätzungen reichen von ${pct(Math.min(...tops))} bis ${pct(Math.max(...tops))}. Mit ${pct(c.hire)} verliert die Einheit höchstens ${mio(c.worst)}, egal wer recht behält.`;
  list.replaceChildren(...v.map(([g, a], i) => el("li", {}, el("b", { text: NAMES[i] }), el("span", { text: `${g > 0 ? "+" : ""}${num(g)} % Wachstum, ${a} % KI. Eigene beste Zahl ${pct(tops[i])}. ${c.losses[i] < 50 ? "Die gemeinsame Zahl kostet hier nichts." : `Die gemeinsame Zahl kostet hier ${mio(c.losses[i])}.`}` }))));
  return c;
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

/* ---------- Vorlage ---------- */
const join = (a) => (a.length > 1 ? a.slice(0, -1).join(", ") + " und " + a.at(-1) : a[0]);
// Unter 15 Punkten Ausschlag kann eine Annahme für 2027 warten.
const matters = (m) => Math.round((m.hi - m.lo) * 100) >= 15;
function drawMemo(p, rows, top, c, moved) {
  const start = startShape(p), today = start[0][0], size = start.flat().reduce((x, y) => x + y, 0), b = state.beliefs, h = state.hire, now = rows.at(-1).total;
  const alt = (o) => pct(best({ ...p, ...o }).hire), points = (k) => Math.round((moved[k].hi - moved[k].lo) * 100);
  const own = Object.keys(state.own).length ? "mit eigenen Werten je Stufe" : "mit öffentlichen Durchschnittswerten je Stufe";
  const HEAD = ["Wert für 2027", "Annahme", "Woher er kommen kann", "Kommt es anders"];
  const row = (...cells) => el("tr", {}, ...cells.map((text, i) => el("td", { text, "data-l": ["", "Annahme", "Quelle", "Sonst"][i] })));
  const P = (text, cls) => el("p", cls ? { text, class: cls } : { text });
  const loss = top.total - now, off = (d) => (Math.round((h + d) * 100) < 0 ? null : now - result(p, h + d));
  const side = [[-0.2, "weniger"], [0.2, "mehr"]].map(([d, w]) => [off(d), w]).filter(([x]) => x !== null && x > 0).map(([x, w]) => `20 Punkte ${w} kosten ${mio(x)}`);
  const kids = [
    el("h3", { text: "Beschlussvorschlag" }),
    P(`Für 2027 stellen wir ${num(rows[0].graduates)} Absolventen je ${num(size)} Beraterinnen und Berater ein, heute sind es ${num(today)}. Das sind ${pct(h)} von heute. Über 2028 entscheiden wir neu.`, "ask"),
    el("h3", { text: "Warum diese Zahl" }),
    P(`Wir rechnen mit ${b.growth ? `${pct(Math.abs(b.growth))} ${b.growth < 0 ? "weniger" : "mehr"}` : "gleich viel"} Projektarbeit, ${Math.round(b.leave * 100) === 100 ? "gleicher Fluktuation wie heute" : `einer Fluktuation von ${pct(b.leave)} des heutigen Werts`} und damit, dass KI 2027 schon ${pct(b.ai27)} der Einstiegsarbeit übernimmt. Die beste Zahl ist dann ${pct(top.hire)}. ${loss < 50 ? "Der Vorschlag entspricht ihr." : `Der Vorschlag kostet bis 2034 ${mio(loss)} gegenüber dieser Zahl.`}${loss < 50 && side.length ? ` ${join(side)}.` : ""}`)
  ];
  if (c && !state.example && state.voices.length > 1) {
    const worst = Math.max(...c.views.map((v, k) => c.tops[k].total - result(v, h)));
    kids.push(P(`Die Einschätzungen in der Runde ergeben ${pct(Math.min(...c.tops.map((t) => t.hire)))} bis ${pct(Math.max(...c.tops.map((t) => t.hire)))}. Mit dem Vorschlag verliert die Einheit höchstens ${mio(worst)}, egal wer recht behält.${worst - c.worst > 50 ? ` Mit ${pct(c.hire)} wären es höchstens ${mio(c.worst)}.` : ""}`));
  }
  const later = { ai31: "ob KI die Pyramide bis 2031 zur Raute macht", fixedPrice: "wie viel wir zum Festpreis verkaufen", juniorPrice: "was Einstiegsarbeit künftig kostet", hireable: "wie viele Erfahrene der Markt hergibt" };
  const keys = Object.keys(later), wait = keys.filter((k) => !matters(moved[k])), ask = keys.filter((k) => matters(moved[k]));
  if (wait.length) kids.push(el("h3", { text: "Was für 2027 warten kann" }), P(`Für diese Zahl ist zweitrangig, ${join(wait.map((k) => later[k]))}. ${wait.length > 1 ? "Jede dieser Fragen" : "Diese Frage"} verschiebt sie für sich um höchstens ${num(Math.max(1, ...wait.map(points)))} Prozentpunkt${Math.max(...wait.map(points)) > 1 ? "e" : ""}. Für das Ergebnis zählt das trotzdem.${wait.includes("ai31") ? ` Das gilt für den Blick auf 2031 nur, solange sich die Runde für 2027 auf denselben KI-Wert einigt, hier ${num(state.beliefs.ai27 * 100)}\u00a0Prozent.` : ""}`));
  if (ask.length) kids.push(el("h3", { text: "Was wir zusätzlich klären müssen" }), P(`Bei diesen Annahmen zählt auch, ${join(ask.map((k) => later[k]))}. Die Zahl verschiebt sich dadurch um bis zu ${num(Math.max(...ask.map(points)))} Prozentpunkte.`));
  const g = b.growth - 0.03, l = b.leave > 1.05 ? 1 : 1.15, a = b.ai27 + 0.05;
  kids.push(el("h3", { text: "Was wir vor der Sitzung abfragen" }),
    el("table", {}, el("thead", {}, el("tr", {}, ...HEAD.map((t) => el("th", { scope: "col", text: t })))),
      el("tbody", {},
        row("Wachstum der Projektarbeit", pct(b.growth), "Vertrieb, Auftragsbestand und offene Angebote", `Bei ${pct(g)} wären es ${alt({ growth: g })}`),
        row("Fluktuation, gemessen an heute", pct(b.leave), "HR, Kündigungen und Austrittsgespräche", `Bei ${pct(l)} wären es ${alt({ leave: l })}`),
        row("Einstiegsarbeit, die KI übernimmt", pct(b.ai27), "Projektleitungen, Stunden aus vergleichbaren Projekten", `Bei ${pct(a)} wären es ${alt({ ai27: a })}`))),
    P("Mitte 2027 vergleichen wir diese drei Werte mit dem, was bis dahin eingetreten ist. Dann nehmen wir auch die Frage nach der Raute wieder auf und legen die Zahl für 2028 fest."),
    el("p", { class: "note", text: `Gerechnet ${own}, ohne interne Daten von Capgemini. Woher die Werte kommen können, ist ein Vorschlag. Stand 30. Dezember 2026.` }));
  $("memo").replaceChildren(...kids);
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
// Ohne eigene Köpfe folgt die Spalte „Personen heute“ der Fluktuation und dem bisherigen Wachstum.
function refreshHeads() {
  if (state.own.headcount) return;
  LEVELS.forEach((_, l) => (document.querySelector(`#own [data-k="headcount-${l}"]`).value = COLS[0].get(params(), l)));
}
function buildOwn() {
  // Auf der letzten Stufe steigt niemand mehr auf, dort gibt es keine Jahre.
  const show = (c, l) => +(c.get ? c.get(params(), l) : params()[c.key][l] * c.scale).toFixed(1);
  $("own").replaceChildren(el("thead", {}, el("tr", {}, el("th", { scope: "col", text: "Stufe" }), ...COLS.map((c) => el("th", { scope: "col", text: c.name })))),
    el("tbody", {}, ...LEVELS.map((name, l) => el("tr", {}, el("th", { scope: "row", text: name }), ...COLS.map((c) => {
      if (c.key === "stay" && l === LEVELS.length - 1) return el("td", { class: "none", text: "offen" });
      const i = el("input", { type: "number", min: c.min, max: c.max, step: c.key === "stay" ? 1 : "any", value: show(c, l), "data-k": `${c.key}-${l}`, "aria-label": `${c.name}, ${name}`, inputmode: "decimal" });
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
  if (q.has("s")) state.voices = q.get("s").split(".").map((x) => x.split("_").map(Number)).filter(([g, a]) => MAP_G.includes(g) && MAP_A.includes(a)).slice(0, NAMES.length), (state.example = false);
}
function link() {
  const a = BELIEFS.map((b) => Math.round(state.beliefs[b.key] * 100)).join("_"), s = state.example ? "" : "&s=" + state.voices.map((v) => v.join("_")).join(".");
  return `${location.origin}${location.pathname}#a=${a}&e=${Math.round(state.hire * 100)}${s}`;
}

buildBeliefs(); buildMap(); buildOwn(); buildSources();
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
$("share").addEventListener("click", async (e) => {
  const b = e.currentTarget, old = "Link zu diesem Stand kopieren";
  // Eigene Werte je Stufe können vertraulich sein und stehen deshalb nie im Link.
  const own = Object.keys(state.own).length ? ", ohne die eigenen Werte je Stufe" : "";
  try { await navigator.clipboard.writeText(link()); b.textContent = "Link kopiert" + own; }
  catch { history.replaceState(null, "", link()); b.textContent = "Link steht jetzt in der Adresszeile" + own; }
  setTimeout(() => (b.textContent = old), own ? 4500 : 2500);
});
let w = innerWidth;
addEventListener("resize", () => { if (innerWidth !== w) { w = innerWidth; schedule(); } });
render();
document.fonts?.ready.then(schedule);
